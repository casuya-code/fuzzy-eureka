/* Animate-class audio production: per-track mixer engine.
   Pure helpers (Node + browser): normalize per-track mixer state (solo / fade / trim),
   compute effective audible state and gain envelopes for playback and export.
   Browser integration adds the per-track mixer UI and live gain refresh. */
(function (root) {
  'use strict';

  const KEYS = ['d', 'm', 'f'];

  function num(v, d) { const n = +v; return Number.isFinite(n) ? n : d; }
  function pos(v) { const n = +v; return Number.isFinite(n) && n > 0 ? n : 0; }
  function clamp01(v) { v = +v; return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; }

  function normTrack(t) {
    t = t || {};
    return {
      solo: !!t.solo,
      fi: pos(t.fi == null ? t.fadeIn : t.fi),
      fo: pos(t.fo == null ? t.fadeOut : t.fo),
      ti: pos(t.ti == null ? t.trimIn : t.ti),
      to: pos(t.to == null ? t.trimOut : t.to)
    };
  }

  function normAmix(a) {
    a = a || {};
    const out = {};
    for (const k of KEYS) out[k] = normTrack(a[k]);
    return out;
  }

  function anySolo(amix) {
    const a = normAmix(amix);
    return KEYS.some(function (k) { return a[k].solo; });
  }

  /* Effective audibility: muted is always off; if any track is soloed, only soloed tracks play. */
  function audible(amix, key, muted) {
    if (muted) return false;
    const a = normAmix(amix);
    if (!anySolo(a)) return true;
    return !!(a[key] && a[key].solo);
  }

  /* Build a per-track playback/export plan in scene seconds.
     o = {key, amix, muted, vol, delay, sourceDur, sceneDur, afIn, afOut}
     - trim in/out (ti/to) trim the source clip: source window [ti, sourceDur - to].
     - track is placed at scene time delay + source offset.
     - scene-level fade in/out (afIn/afOut) remains a global envelope over the scene.
     - per-track fades (fi/fo) apply over the trimmed clip start/end. */
  function plan(o) {
    o = o || {};
    const key = KEYS.indexOf(o.key) >= 0 ? o.key : 'd';
    const amix = normAmix(o.amix);
    const tr = amix[key];
    const muted = !!o.muted;
    const aud = audible(amix, key, muted);
    const vol = Math.max(0, num(o.vol, 1));
    const delay = pos(o.delay);
    const sceneDur = pos(o.sceneDur);
    const afIn = pos(o.afIn);
    const afOut = pos(o.afOut);
    const sourceDur = pos(o.sourceDur);
    let start = delay + tr.ti;
    let end = delay + Math.max(tr.ti, sourceDur - tr.to);
    if (sceneDur > 0) end = Math.min(end, sceneDur);
    const empty = !(sourceDur > 0) || !(end > start + 1e-9);
    return {
      key: key,
      audible: aud && !empty,
      muted: muted,
      empty: empty,
      vol: vol,
      delay: delay,
      start: start,
      end: end,
      sceneDur: sceneDur,
      afIn: afIn,
      afOut: afOut,
      ti: tr.ti,
      to: tr.to,
      fi: tr.fi,
      fo: tr.fo,
      solo: tr.solo,
      sourceDur: sourceDur,
      anySolo: anySolo(amix)
    };
  }

  /* Effective linear gain at scene time t for a plan. */
  function gainAt(p, t) {
    if (!p || !p.audible) return 0;
    if (!(t >= p.start - 1e-9) || !(t <= p.end + 1e-9)) return 0;
    let g = p.vol;
    if (p.fi > 0 && t < p.start + p.fi) g *= clamp01((t - p.start) / p.fi);
    if (p.fo > 0 && t > p.end - p.fo) g *= clamp01((p.end - t) / p.fo);
    if (p.afIn > 0 && t < p.afIn) g *= clamp01(t / p.afIn);
    if (p.afOut > 0 && p.sceneDur > 0 && t > p.sceneDur - p.afOut) g *= clamp01((p.sceneDur - t) / p.afOut);
    return Math.max(0, g);
  }

  /* Breakpoints (scene time, gain) over [from, to] clipped to the plan's active window,
     including fade boundaries so linear ramps between points are exact. Optional base multiplier. */
  function breakpoints(p, from, to, base) {
    if (!p || !p.audible) return [];
    const f = Math.max(0, num(from, 0));
    const tt = Number.isFinite(+to) ? +to : (p.sceneDur > 0 ? p.sceneDur : p.end);
    const a = Math.max(p.start, f);
    const b = Math.min(p.end, tt);
    if (!(b > a + 1e-9)) return [];
    const times = [a, b];
    function push(t) { if (t > a + 1e-9 && t < b - 1e-9) times.push(t); }
    if (p.fi > 0) push(p.start + p.fi);
    if (p.fo > 0) push(p.end - p.fo);
    if (p.afIn > 0) push(p.afIn);
    if (p.afOut > 0 && p.sceneDur > 0) push(p.sceneDur - p.afOut);
    times.sort(function (x, y) { return x - y; });
    const uniq = [];
    for (const t of times) {
      if (!uniq.length || t - uniq[uniq.length - 1] > 1e-6) uniq.push(t);
    }
    const mult = base == null ? 1 : +base;
    return uniq.map(function (t) {
      return [Math.round(t * 1e6) / 1e6, Math.round(gainAt(p, t) * (Number.isFinite(mult) ? mult : 1) * 1e6) / 1e6];
    });
  }

  /* Slice a plan over scene interval [sceneFrom, sceneTo]. Times in the result (`at`, points[][0])
     are relative to sceneFrom (output timeline starting at 0). */
  function slice(p, sceneFrom, sceneTo) {
    const from = Math.max(0, num(sceneFrom, 0));
    const bp = breakpoints(p, from, sceneTo);
    if (!bp.length) {
      return { silent: true, at: 0, dur: 0, offset: 0, points: [], from: from, to: toNum(sceneTo) };
    }
    const a = bp[0][0], b = bp[bp.length - 1][0];
    return {
      silent: false,
      at: Math.round((a - from) * 1e6) / 1e6,
      dur: Math.round((b - a) * 1e6) / 1e6,
      offset: Math.round((a - (p.delay || 0)) * 1e6) / 1e6,
      points: bp.map(function (pt) { return [Math.round((pt[0] - from) * 1e6) / 1e6, pt[1]]; }),
      from: from,
      to: toNum(sceneTo)
    };
  }
  function toNum(v) { const n = +v; return Number.isFinite(n) ? n : 0; }

  /* Plan an FX clip placed on the FX track ('f').
     o = {clip, start, sourceDur, sceneDur, trackVol, trackMuted, amix, afIn, afOut}
     clip = {dur, v, fadeIn, fadeOut, muted}
     - clip.dur trims the clip from the start (never past sourceDur); absent/0 = full source.
     - clip.v is a 0..1 clip gain (legacy 0..100 values are normalized).
     - clip.fadeIn/fadeOut are linear fades inside the trimmed clip window (clamped, non-overlapping).
     - trackVol/amix/afIn/afOut apply the FX track fader, solo/mute and scene fades.
     Returns a plan compatible with gainAt/breakpoints/slice. */
  function clipPlan(o) {
    o = o || {};
    const c = (o.clip && typeof o.clip === 'object') ? o.clip : {};
    const amix = normAmix(o.amix);
    const tr = amix.f;
    const muted = !!(o.trackMuted || c.muted);
    const aud = audible(amix, 'f', muted);
    const sourceDur = pos(o.sourceDur);
    const start = pos(o.start);
    const sceneDur = pos(o.sceneDur);
    const rawDur = pos(c.dur) || sourceDur;
    const clipDur = sourceDur > 0 ? Math.min(rawDur, sourceDur) : rawDur;
    let end = start + clipDur;
    if (sceneDur > 0) end = Math.min(end, sceneDur);
    const empty = !(sourceDur > 0) || !(clipDur > 0) || !(end > start + 1e-9);
    let vRaw = (c.v == null) ? 1 : num(c.v, 1);
    if (vRaw > 1.5) vRaw = vRaw / 100; // tolerate legacy 0..100 clip gains
    const clipVol = Math.max(0, vRaw);
    const trackVol = Math.max(0, num(o.trackVol == null ? 1 : o.trackVol, 1));
    const fi = Math.min(pos(c.fadeIn), clipDur);
    const fo = Math.min(pos(c.fadeOut), Math.max(0, clipDur - fi));
    return {
      key: 'f',
      audible: aud && !empty,
      muted: muted,
      empty: empty,
      vol: clipVol * trackVol,
      delay: start,
      start: start,
      end: end,
      sceneDur: sceneDur,
      afIn: pos(o.afIn),
      afOut: pos(o.afOut),
      ti: 0,
      to: 0,
      fi: fi,
      fo: fo,
      solo: tr.solo,
      sourceDur: sourceDur,
      anySolo: anySolo(amix)
    };
  }

  const api = {
    KEYS: KEYS,
    normTrack: normTrack,
    normAmix: normAmix,
    anySolo: anySolo,
    audible: audible,
    plan: plan,
    clipPlan: clipPlan,
    gainAt: gainAt,
    breakpoints: breakpoints,
    slice: slice
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaAudioMix = api;

})(typeof globalThis !== 'undefined' ? globalThis : this);

/* ------------------------------ Browser integration ------------------------------ */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const AM = window.AvaAudioMix;
  if (!AM) return;

  function $(id) { return document.getElementById(id); }
  const ROWS = [['d', 'D'], ['m', 'M'], ['f', 'F']];

  function currentScene() {
    try {
      if (typeof SC !== 'undefined' && SC && SC[si]) return SC[si];
    } catch (e) {}
    return null;
  }

  function fieldId(k, K, suffix) { return 'amix' + K + suffix; }

  function readUI() {
    const a = AM.normAmix(null);
    for (const pair of ROWS) {
      const k = pair[0], K = pair[1];
      const solo = $( 'solo' + K);
      const fi = $(fieldId(k, K, 'In'));
      const fo = $(fieldId(k, K, 'Out'));
      const ti = $(fieldId(k, K, 'Ti'));
      const to = $(fieldId(k, K, 'To'));
      a[k] = {
        solo: !!(solo && solo.checked),
        fi: Math.max(0, +((fi && fi.value) || 0) || 0),
        fo: Math.max(0, +((fo && fo.value) || 0) || 0),
        ti: Math.max(0, +((ti && ti.value) || 0) || 0),
        to: Math.max(0, +((to && to.value) || 0) || 0)
      };
    }
    return a;
  }

  function updateInfo(a) {
    const el = $('amixInfo');
    if (!el) return;
    const solo = AM.anySolo(a);
    const parts = ROWS.map(function (pair) {
      const k = pair[0], K = pair[1];
      const muted = !!(($(k === 'd' ? 'dm' : k === 'm' ? 'mm' : 'fm') || {}).checked);
      const on = AM.audible(a, k, muted);
      const t = a[k];
      const flags = [];
      if (t.solo) flags.push('solo');
      if (t.fi || t.fo) flags.push('fade ' + t.fi + '/' + t.fo);
      if (t.ti || t.to) flags.push('trim ' + t.ti + '/' + t.to);
      return (k === 'f' ? 'FX' : K) + ':' + (on ? 'on' : 'off') + (flags.length ? ' (' + flags.join(', ') + ')' : '');
    });
    el.textContent = 'Mixer: ' + parts.join(' · ') + (solo ? ' — solo active' : '');
  }

  function writeUI(amix) {
    const a = AM.normAmix(amix);
    for (const pair of ROWS) {
      const k = pair[0], K = pair[1];
      const t = a[k];
      const set = function (id, prop, val) {
        const el = $(id);
        if (!el) return;
        if (el[prop] !== val) el[prop] = val;
      };
      set('solo' + K, 'checked', !!t.solo);
      set(fieldId(k, K, 'In'), 'value', String(t.fi));
      set(fieldId(k, K, 'Out'), 'value', String(t.fo));
      set(fieldId(k, K, 'Ti'), 'value', String(t.ti));
      set(fieldId(k, K, 'To'), 'value', String(t.to));
    }
    updateInfo(a);
  }

  function trackRefs() {
    const out = [];
    const cfg = [
      ['d', function () { return typeof aud !== 'undefined' ? aud : null; }, function () { return typeof G1 !== 'undefined' ? G1 : null; }, 'dv', 'dm'],
      ['m', function () { return typeof aud2 !== 'undefined' ? aud2 : null; }, function () { return typeof G2 !== 'undefined' ? G2 : null; }, 'mv', 'mm'],
      ['f', function () { return typeof aud3 !== 'undefined' ? aud3 : null; }, function () { return typeof G3 !== 'undefined' ? G3 : null; }, 'fv', 'fm']
    ];
    for (const c of cfg) {
      let aEl = null, gNode = null;
      try { aEl = c[1](); } catch (e) {}
      try { gNode = c[2](); } catch (e) {}
      out.push({ key: c[0], audio: aEl, gain: gNode, volId: c[3], muteId: c[4] });
    }
    return out;
  }

  function trackVolume(k) {
    const id = k === 'd' ? 'dv' : k === 'm' ? 'mv' : 'fv';
    const el = $(id);
    const fallback = k === 'd' ? 100 : k === 'm' ? 40 : 70;
    const raw = el && el.value !== '' ? +el.value : fallback;
    return Math.max(0, (Number.isFinite(raw) ? raw : fallback) / 100);
  }

  function trackMuted(k) {
    const id = k === 'd' ? 'dm' : k === 'm' ? 'mm' : 'fm';
    const el = $(id);
    return !!(el && el.checked);
  }

  /* Apply effective static gains (solo/mute/volume) right now. During playback this replaces
     any running automated envelope with the new static level until the next play/schedule. */
  function refreshGains(amix) {
    const a = AM.normAmix(amix || (currentScene() && currentScene().amix));
    const now = (typeof ACX !== 'undefined' && ACX && Number.isFinite(ACX.currentTime)) ? ACX.currentTime : 0;
    for (const ref of trackRefs()) {
      const on = AM.audible(a, ref.key, trackMuted(ref.key));
      const g = on ? trackVolume(ref.key) : 0;
      try {
        if (ref.gain && ref.gain.gain) {
          if (typeof ACX !== 'undefined' && ACX) {
            ref.gain.gain.cancelScheduledValues(now);
            ref.gain.gain.setValueAtTime(g, now);
          } else {
            ref.gain.gain.value = g;
          }
        } else if (ref.audio) {
          ref.audio.volume = Math.min(1, Math.max(0, g));
        }
      } catch (e) {}
    }
  }
  window.__refreshAudioMixGains = function () { refreshGains(); };

  function saveMix(persist) {
    const s = currentScene();
    if (window.__procBlock && window.__procBlock()) {
      const keep = AM.normAmix(s && s.amix);
      writeUI(keep);
      refreshGains(keep);
      return keep;
    }
    const a = readUI();
    if (s) s.amix = a;
    updateInfo(a);
    refreshGains(a);
    if (persist !== false) {
      try { if (typeof save === 'function') save(); } catch (e) {}
    }
    return a;
  }
  window.__readAudioMix = readUI;
  window.__audioMixFromUI = saveMix;
  window.__syncAudioMixUI = function (amix) {
    const s = currentScene();
    const proc = window._sceneIsProcedural && window._sceneIsProcedural();
    const a = AM.normAmix(amix || (s && s.amix));
    if (s && !proc) s.amix = a;
    writeUI(a);
    refreshGains(a);
    return a;
  };
  window.__resetAudioMixUI = function () {
    const s = currentScene();
    if (window.__procBlock && window.__procBlock()) {
      const keep = AM.normAmix(s && s.amix);
      writeUI(keep);
      refreshGains(keep);
      return keep;
    }
    const zero = AM.normAmix(null);
    if (s) s.amix = zero;
    writeUI(zero);
    refreshGains(zero);
    return zero;
  };

  const root = $('amixPanel');
  if (!root) return;
  for (const pair of ROWS) {
    const k = pair[0], K = pair[1];
    const ids = ['solo' + K, fieldId(k, K, 'In'), fieldId(k, K, 'Out'), fieldId(k, K, 'Ti'), fieldId(k, K, 'To')];
    for (const id of ids) {
      const el = $(id);
      if (!el || el.dataset.amixBound === '1') continue;
      el.dataset.amixBound = '1';
      el.addEventListener('input', function () { saveMix(false); });
      el.addEventListener('change', function () { saveMix(true); });
    }
  }

  // Wire main transport track controls (volume/mute/pan) to refresh mix + persist.
  const mainIds = ['dv','dm','dp','mv','mm','mpan','fv','fm','fxpan','afIn','afOut'];
  for (const id of mainIds) {
    const el = $(id);
    if (!el || el.dataset.amixBound === '1') continue;
    el.dataset.amixBound = '1';
    const handler = function (persist) {
      const s = currentScene();
      if (window.__procBlock && window.__procBlock()) { if (s) window.__syncAudioMixUI(s.amix || null); return; }
      // keep pan nodes in sync
      try {
        if (id === 'dp' && window.P1) window.P1.pan.value = (+el.value || 0) / 100;
        if (id === 'mpan' && window.P2) window.P2.pan.value = (+el.value || 0) / 100;
        if (id === 'fxpan' && window.P3) window.P3.pan.value = (+el.value || 0) / 100;
      } catch (e) {}
      const a = AM.normAmix(s && s.amix);
      if (s) s.amix = a;
      updateInfo(a);
      refreshGains(a);
      if (persist) { try { if (typeof save === 'function') save(); } catch (e) {} }
    };
    el.addEventListener('input', function () { handler(false); });
    el.addEventListener('change', function () { handler(true); });
  }
  window.__syncAudioMixUI();
})();
