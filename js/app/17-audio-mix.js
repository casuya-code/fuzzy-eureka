/* Animate-class audio production: per-track mixer engine.
   Pure helpers (Node + browser): normalize per-track mixer state (solo / fade / trim),
   compute effective audible state and gain envelopes for playback and export.
   Browser integration adds the per-track mixer UI and live gain refresh. */
(function (root) {
  'use strict';

  const KEYS = ['d', 'm', 'f'];
  const SYNC_MODES = ['event', 'start', 'stop', 'stream'];

  function normSync(v) {
    const s = String(v == null ? '' : v).toLowerCase();
    return SYNC_MODES.indexOf(s) >= 0 ? s : 'event';
  }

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
     are relative to sceneFrom (output timeline starting at 0).
     Optional sync mode (queue 14 pass 2); omitted keeps the legacy timeline-locked ('stream') behavior:
     - stream: timeline-locked; entering mid-clip starts at the matching source offset.
     - event/start: one-shot trigger; audible only when the play/export window reaches the clip start
       (never picks up mid-clip). In this single-clip-per-track model both share the deterministic
       trigger window; start additionally restarts from the trimmed clip head on replay/loop.
     - stop: stop marker only; emits no audio in the single-clip-per-track model. */
  function slice(p, sceneFrom, sceneTo, mode) {
    const from = Math.max(0, num(sceneFrom, 0));
    const md = mode == null ? 'stream' : normSync(mode);
    if (p && p.audible && (md === 'stop' || ((md === 'event' || md === 'start') && p.start < from - 1e-9))) {
      return { silent: true, at: 0, dur: 0, offset: 0, points: [], from: from, to: toNum(sceneTo), mode: md };
    }
    const bp = breakpoints(p, from, sceneTo);
    if (!bp.length) {
      return { silent: true, at: 0, dur: 0, offset: 0, points: [], from: from, to: toNum(sceneTo), mode: md };
    }
    const a = bp[0][0], b = bp[bp.length - 1][0];
    return {
      silent: false,
      at: Math.round((a - from) * 1e6) / 1e6,
      dur: Math.round((b - a) * 1e6) / 1e6,
      offset: Math.round((a - (p.delay || 0)) * 1e6) / 1e6,
      points: bp.map(function (pt) { return [Math.round((pt[0] - from) * 1e6) / 1e6, pt[1]]; }),
      from: from,
      to: toNum(sceneTo),
      mode: md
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

  /* Hold-aware scene timing. frameTime(scene, frameIndex) is the start time (seconds)
     of frameIndex in the scene, counting frame holds. frameRange(scene, a, b) returns
     the start time/duration of the inclusive frame range and the whole scene duration. */
  function frameTime(scene, frameIndex) {
    const fps = Math.max(1, num(scene && scene.fps, 12) || 12);
    const fr = (scene && Array.isArray(scene.frames)) ? scene.frames : [];
    const idx = Math.max(0, Math.floor(num(frameIndex, 0)));
    let t = 0;
    for (let i = 0; i < idx && i < fr.length; i++) t += Math.max(1, num(fr[i] && fr[i].h, 1)) / fps;
    return t;
  }

  function frameRange(scene, startFrame, endFrame) {
    const fps = Math.max(1, num(scene && scene.fps, 12) || 12);
    const fr = (scene && Array.isArray(scene.frames)) ? scene.frames : [];
    const last = Math.max(0, fr.length - 1);
    const a = Math.min(last, Math.max(0, Math.floor(num(startFrame, 0))));
    const b = Math.min(last, Math.max(a, Math.floor(num(endFrame, last))));
    let from = 0, dur = 0, sceneDur = 0;
    for (let i = 0; i < fr.length; i++) {
      const h = Math.max(1, num(fr[i] && fr[i].h, 1)) / fps;
      if (i < a) from += h;
      if (i >= a && i <= b) dur += h;
      sceneDur += h;
    }
    return { fps: fps, a: a, b: b, from: from, dur: dur, sceneDur: sceneDur };
  }

  /* ---------------- Advanced lip-sync / viseme analysis (queue 37 pass 2) ----------------
     Pure helpers (Node + browser). Acoustic frames are mapped onto the 8 mouth/viseme
     slots (Shut, Small, Mid, Wide, Round, Teeth, Frown, Smile) using loudness plus
     spectral-balance / zero-crossing / energy-slope cues, with hysteresis via a small
     bonus for the previous viseme. This is an acoustic viseme heuristic, not speech
     recognition or phoneme alignment. */
  const VISEMES = ['Shut', 'Small', 'Mid', 'Wide', 'Round', 'Teeth', 'Frown', 'Smile'];
  const VISEME_FALLBACK = [
    [0, 1, 2, 3],       // Shut
    [1, 2, 0, 3, 4],    // Small
    [2, 1, 3, 4, 7, 6], // Mid
    [3, 2, 7, 4, 5],    // Wide
    [4, 2, 3, 1],       // Round
    [5, 7, 3, 2],       // Teeth
    [6, 2, 1, 4],       // Frown
    [7, 3, 2, 5]        // Smile
  ];

  function _clamp01(v) { v = +v; return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; }
  function _gauss(x, c, w) { return Math.max(0, 1 - Math.abs(x - c) / Math.max(1e-6, w)); }

  function extractLipFeatures(samples, sampleRate, t0, t1) {
    const sr = Math.max(1, +sampleRate || 44100);
    const n = samples && samples.length ? samples.length : 0;
    const a = Math.max(0, Math.floor((+t0 || 0) * sr));
    const z = Math.min(n, Math.max(a, Math.floor((+t1 == null ? (n / sr) : +t1) * sr)));
    if (z <= a) return { rms: 0, zcr: 0, lowRatio: 0, midRatio: 0, highRatio: 0 };
    const alphaLow = 1 - Math.exp(-2 * Math.PI * 500 / sr);
    const alphaMid = 1 - Math.exp(-2 * Math.PI * 2000 / sr);
    let lpLow = 0, lpMid = 0, total = 0, low = 0, high = 0, cross = 0, prev = 0, prevSet = false;
    for (let i = a; i < z; i++) {
      const x = +samples[i] || 0;
      lpLow += alphaLow * (x - lpLow);
      lpMid += alphaMid * (x - lpMid);
      const hi = x - lpMid;
      total += x * x; low += lpLow * lpLow; high += hi * hi;
      if (prevSet && ((x >= 0) !== (prev >= 0))) cross++;
      prev = x; prevSet = true;
    }
    const cnt = z - a;
    const totalE = total + 1e-12;
    const lowRatio = Math.max(0, Math.min(1, low / totalE));
    const highRatio = Math.max(0, Math.min(1, high / totalE));
    const midRatio = Math.max(0, 1 - lowRatio - highRatio);
    return {
      rms: Math.sqrt(total / cnt),
      zcr: cross / cnt,
      lowRatio: lowRatio,
      midRatio: midRatio,
      highRatio: highRatio
    };
  }

  function classifyViseme(features, prevViseme, sensitivity) {
    const f = features || {};
    const sens = Number.isFinite(+sensitivity) ? Math.max(0.1, Math.min(4, +sensitivity)) : 1;
    const a = Math.max(0, (+f.amp || 0) * sens);
    const low = _clamp01(f.lowRatio), high = _clamp01(f.highRatio);
    const mid = _clamp01(f.midRatio != null ? f.midRatio : (1 - low - high));
    const zc = _clamp01((+f.zcr || 0) / 0.12);
    const sl = +f.slope || 0;
    const sc = new Array(8).fill(0);
    sc[0] = a < 0.10 ? 1.0 + (0.10 - a) * 10 : Math.max(0, 0.55 - a * 1.5);
    sc[1] = _gauss(a, 0.18, 0.17) * (0.75 + 0.25 * mid) - Math.max(0, low - 0.55) * 0.9 - Math.max(0, high - 0.45) * 0.9;
    sc[2] = _gauss(a, 0.44, 0.30) * (0.75 + 0.35 * mid) + 0.10 - Math.max(0, low - 0.62) * 1.3 - Math.max(0, high - 0.40) * 0.9;
    sc[3] = Math.max(0, Math.min(1.4, (a - 0.34) / 0.34)) * (0.55 + 0.45 * mid) + 0.25 * _clamp01((a - 0.50) / 0.4)
      - Math.max(0, low - 0.62) * 1.1 - Math.max(0, high - 0.48) * 1.3;
    sc[4] = Math.max(0, Math.min(1.5, (low - 0.46) / 0.22)) + (a > 0.10 ? 0.35 : -0.25)
      + 0.15 * _clamp01((a - 0.15) / 0.3) - Math.abs(sl) * 0.25 - Math.max(0, high - 0.28) * 1.2;
    sc[5] = Math.max(0, Math.min(1.5, (high - 0.20) / 0.20)) + 0.35 * zc + (a > 0.08 ? 0.30 : -0.25)
      - Math.abs(sl) * 0.15 + 0.25 * _clamp01((zc - 0.5) / 0.5);
    sc[6] = Math.max(0, Math.min(1.4, (low - 0.32) / 0.24)) + 0.55 * _clamp01(-sl * 3)
      + (a > 0.08 ? 0.25 : -0.25) - Math.max(0, low - 0.68) * 1.7 - Math.max(0, high - 0.35) * 1.0
      + 0.15 * _clamp01((mid - 0.25) / 0.3);
    sc[7] = Math.max(0, Math.min(1.4, (high - 0.12) / 0.22)) + 0.55 * _clamp01(sl * 3)
      + (a > 0.22 ? 0.32 : -0.25) + 0.20 * _clamp01((zc - 0.15) / 0.5) - Math.max(0, low - 0.55) * 1.2
      + 0.10 * _clamp01((mid - 0.20) / 0.3);
    for (let i = 0; i < sc.length; i++) sc[i] = Math.max(0, sc[i]);
    const prev = (prevViseme == null || prevViseme < 0 || prevViseme > 7) ? -1 : (+prevViseme | 0);
    if (prev >= 0) sc[prev] += 0.12;
    let best = 0;
    for (let i = 1; i < sc.length; i++) if (sc[i] > sc[best]) best = i;
    let second = 0;
    for (let i = 0; i < sc.length; i++) if (i !== best && sc[i] > second) second = sc[i];
    return { viseme: best, name: VISEMES[best], confidence: Math.max(0, sc[best] - second), score: sc[best], scores: sc };
  }

  function fallbackViseme(target, available) {
    const t = Math.max(0, Math.min(7, +target | 0));
    const ok = Array.isArray(available) ? available : [];
    const order = VISEME_FALLBACK[t] || [t];
    for (let i = 0; i < order.length; i++) if (ok[order[i]]) return order[i];
    for (let i = 0; i < ok.length; i++) if (ok[i]) return i;
    return -1;
  }

  function analyzeLipFrames(samples, sampleRate, spans, opts) {
    opts = opts || {};
    const sensitivity = Number.isFinite(+opts.sensitivity) ? +opts.sensitivity : 1;
    const list = Array.isArray(spans) ? spans : [];
    const raw = list.map(function (sp) {
      const t0 = Array.isArray(sp) ? sp[0] : sp.t0;
      const t1 = Array.isArray(sp) ? sp[1] : sp.t1;
      return extractLipFeatures(samples, sampleRate, t0, t1);
    });
    const rmss = raw.map(function (f) { return f.rms; }).filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    const peak = rmss.length ? rmss[Math.min(rmss.length - 1, Math.floor(rmss.length * 0.95))] : 0;
    const amps = raw.map(function (f) { return peak > 1e-9 ? f.rms / peak : 0; });
    const frames = [];
    let prev = -1;
    for (let i = 0; i < raw.length; i++) {
      const a = Math.max(0, amps[i] * (sensitivity));
      const prevA = i > 0 ? amps[i - 1] * sensitivity : a;
      const nextA = i + 1 < amps.length ? amps[i + 1] * sensitivity : a;
      const slope = Math.max(-2, Math.min(2, (nextA - prevA) * 0.5));
      const feature = { amp: a, rms: raw[i].rms, zcr: raw[i].zcr, lowRatio: raw[i].lowRatio, midRatio: raw[i].midRatio, highRatio: raw[i].highRatio, slope: slope };
      const cls = classifyViseme(feature, prev, 1);
      prev = cls.viseme;
      frames.push({ amp: a, zcr: feature.zcr, lowRatio: feature.lowRatio, midRatio: feature.midRatio, highRatio: feature.highRatio, slope: slope, viseme: cls.viseme, name: cls.name, confidence: cls.confidence, score: cls.score, scores: cls.scores });
    }
    return { frames: frames, visemes: frames.map(function (f) { return f.viseme; }), peak: peak, count: frames.length };
  }

  function analyzeLipSync(samples, sampleRate, opts) {
    opts = opts || {};
    const sr = Math.max(1, +sampleRate || 44100);
    const n = samples && samples.length ? samples.length : 0;
    const dur = n / sr;
    const fps = Math.max(1, +opts.fps || 12);
    const start = Math.max(0, +opts.start || 0);
    const end = opts.end == null ? dur : Math.min(dur, Math.max(start, +opts.end || 0));
    const spans = [];
    const frame = 1 / fps;
    for (let t = start; t < end - 1e-9; t += frame) spans.push([t, Math.min(end, t + frame)]);
    return analyzeLipFrames(samples, sr, spans, opts);
  }

  const lipSync = {
    VISEMES: VISEMES,
    FALLBACK: VISEME_FALLBACK,
    extractFeatures: extractLipFeatures,
    classify: classifyViseme,
    fallbackSlot: fallbackViseme,
    analyzeFrames: analyzeLipFrames,
    analyze: analyzeLipSync
  };

  const api = {
    KEYS: KEYS,
    SYNC_MODES: SYNC_MODES,
    normSync: normSync,
    normTrack: normTrack,
    normAmix: normAmix,
    anySolo: anySolo,
    audible: audible,
    plan: plan,
    clipPlan: clipPlan,
    gainAt: gainAt,
    breakpoints: breakpoints,
    slice: slice,
    frameTime: frameTime,
    frameRange: frameRange,
    lipSync: lipSync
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

/* --------------------- Shared offline mixdown (MP4 / WebM-WAV / HTML runtime) --------------------- */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  const AM = window.AvaAudioMix;
  if (!AM) return;

  function hasSceneAudio(scene) {
    if (!scene) return false;
    if (scene.auD || scene.au2D || scene.au3D) return true;
    const fx = scene.fx || [];
    for (let i = 0; i < fx.length; i++) if (fx[i] && (fx[i].d || fx[i].b)) return true;
    const cues = scene._sceneScript && scene._sceneScript.audioCues;
    return !!(cues && cues.length);
  }

  function audioBufferToWav(buffer) {
    const numCh = Math.min(2, Math.max(1, buffer.numberOfChannels || 1));
    const sr = buffer.sampleRate || 48000;
    const len = buffer.length | 0;
    const bps = 16; const block = numCh * 2; const dataLen = len * block;
    const ab = new ArrayBuffer(44 + dataLen); const v = new DataView(ab);
    function ws(off, str) { for (let i = 0; i < str.length; i++) v.setUint8(off + i, str.charCodeAt(i)); }
    ws(0, 'RIFF'); v.setUint32(4, 36 + dataLen, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, numCh, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * block, true); v.setUint16(32, block, true); v.setUint16(34, bps, true);
    ws(36, 'data'); v.setUint32(40, dataLen, true);
    const ch0 = buffer.getChannelData(0); const ch1 = numCh > 1 ? buffer.getChannelData(1) : ch0;
    let o = 44;
    for (let i = 0; i < len; i++) {
      const s0 = Math.max(-1, Math.min(1, ch0[i] || 0));
      const s1 = Math.max(-1, Math.min(1, ch1[i] || 0));
      v.setInt16(o, s0 < 0 ? s0 * 0x8000 : s0 * 0x7FFF, true); o += 2;
      if (numCh > 1) { v.setInt16(o, s1 < 0 ? s1 * 0x8000 : s1 * 0x7FFF, true); o += 2; }
    }
    return new Blob([ab], { type: 'audio/wav' });
  }

  function decodeDataUri(off, u) {
    return new Promise(function (resolve) {
      try {
        const txt = String(u || '');
        const comma = txt.indexOf(',');
        if (comma < 0 || txt.slice(0, 5) !== 'data:') return resolve(null);
        const bin = atob(txt.slice(comma + 1));
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        off.decodeAudioData(arr.buffer.slice(0)).then(resolve, function () { resolve(null); });
      } catch (e) { resolve(null); }
    });
  }

  /* Render a multi-scene / multi-range audio mixdown offline.
     segs = [{s: scene, a: startFrame, b: endFrame}]
     opts = {sampleRate: 48000}
     Uses the same AvaAudioMix plan/slice/breakpoints/clipPlan envelopes and
     hold-aware frame timing as preview playback, and sample-quantizes source
     start/stop/offset to the output sample grid. Returns an AudioBuffer. */
  async function renderOfflineMix(segs, opts) {
    opts = opts || {};
    const list = [];
    for (const raw of (segs || [])) {
      if (!raw || !raw.s) continue;
      const s = raw.s;
      const last = s.frames && s.frames.length ? s.frames.length - 1 : 0;
      const r = AM.frameRange(s, raw.a == null ? 0 : raw.a, raw.b == null ? last : raw.b);
      if (r.dur > 0) list.push({ s: s, r: r });
    }
    if (!list.length) return null;
    const SR = Math.max(8000, Math.round(+opts.sampleRate || 48000));
    let total = 0;
    for (const p of list) { p.T0 = total; total += p.r.dur; }
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return null;
    const off = new OAC(2, Math.max(1, Math.ceil(total * SR)), SR);
    const qSamp = function (v) { return Math.round(Math.max(0, v) * SR) / SR; };
    const addPan = function (node, pan) {
      let out = node;
      if (off.createStereoPanner) {
        const pn = off.createStereoPanner();
        pn.pan.value = Math.max(-1, Math.min(1, +pan || 0));
        node.connect(pn); out = pn;
      }
      out.connect(off.destination);
      return out;
    };
    const scheduleGain = function (gn, points, baseT) {
      for (let pi = 0; pi < points.length; pi++) {
        const pt = points[pi];
        const tt = Math.max(0, Math.min(total, baseT + pt[0]));
        const gv = Math.max(0, +pt[1] || 0);
        if (pi === 0) gn.gain.setValueAtTime(gv, tt);
        else gn.gain.linearRampToValueAtTime(gv, tt);
      }
    };
    const scheduleSlice = function (buf, sl, pan, baseT) {
      const src = off.createBufferSource(); src.buffer = buf;
      const gn = off.createGain();
      scheduleGain(gn, sl.points, baseT);
      src.connect(gn); addPan(gn, pan);
      const outAt = baseT + sl.at;
      const startAt = qSamp(outAt);
      const stopAt = qSamp(outAt + sl.dur);
      const offS = qSamp(sl.offset);
      if (stopAt > startAt + (1 / SR)) { try { src.start(startAt, offS); src.stop(stopAt); } catch (e) {} }
    };

    for (const p of list) {
      const s = p.s, r = p.r, T0 = p.T0;
      const amix = AM.normAmix(s.amix);
      const sceneDur = r.sceneDur;
      const afIn = Math.max(0, +s.afIn || 0);
      const afOut = Math.max(0, +s.afOut || 0);
      const trk = [
        { u: s.auD, key: 'd', d: s.d1 || 0, vol: (s.dv == null ? 100 : s.dv) / 100, muted: !!s.dm, pan: (+s.dp || 0) / 100 },
        { u: s.au2D, key: 'm', d: s.d2 || 0, vol: (s.mv == null ? 40 : s.mv) / 100, muted: !!s.mm, pan: (+s.mpan || 0) / 100 },
        { u: s.au3D, key: 'f', d: s.d3 || 0, vol: (s.fv == null ? 70 : s.fv) / 100, muted: !!s.fm, pan: (+s.fp || 0) / 100 }
      ];
      for (const t of trk) {
        if (!t.u) continue;
        if (!AM.audible(amix, t.key, t.muted)) continue;
        const buf = await decodeDataUri(off, t.u);
        if (!buf) continue;
        const plan = AM.plan({ key: t.key, amix: amix, muted: t.muted, vol: t.vol, delay: t.d, sourceDur: buf.duration, sceneDur: sceneDur, afIn: afIn, afOut: afOut });
        if (!plan.audible) continue;
        const syncKey = t.key === 'd' ? 'dSync' : t.key === 'm' ? 'mSync' : 'fSync';
        const sl = AM.slice(plan, r.from, r.from + r.dur, AM.normSync(s[syncKey]));
        if (sl.silent) continue;
        scheduleSlice(buf, sl, t.pan, T0);
      }

      const fOn = AM.audible(amix, 'f', !!s.fm);
      const fvol = (s.fv == null ? 70 : +s.fv) / 100;
      const fMode = AM.normSync(s.fSync);
      for (const c of (s.fx || [])) {
        if (!c || (!c.d && !c.b)) continue;
        let buf = c.b || null;
        if (!buf) buf = await decodeDataUri(off, c.d);
        if (!buf) continue;
        const startInScene = AM.frameTime(s, +c.f || 0);
        const cp = AM.clipPlan({ clip: c, start: startInScene, sourceDur: buf.duration, sceneDur: sceneDur, trackVol: fvol, trackMuted: !fOn, amix: amix, afIn: afIn, afOut: afOut });
        if (!cp.audible) continue;
        const sl = AM.slice(cp, r.from, r.from + r.dur, fMode);
        if (sl.silent) continue;
        scheduleSlice(buf, sl, (+s.fp || 0) / 100, T0);
      }

      const anim = s._sceneScript;
      if (anim && anim.audioCues && anim.audioCues.length && typeof _viralScheduleCues === 'function') {
        const fxPlan = AM.plan({ key: 'f', amix: amix, muted: !!s.fm, vol: fvol, delay: 0, sourceDur: sceneDur, sceneDur: sceneDur, afIn: afIn, afOut: afOut });
        const pts = fxPlan.audible ? AM.breakpoints(fxPlan, r.from, r.from + r.dur, 1) : [];
        if (pts.length) {
          const cg = off.createGain();
          for (let pi = 0; pi < pts.length; pi++) {
            const pt = pts[pi];
            const tt = Math.max(0, Math.min(total, T0 + pt[0] - r.from));
            const gv = Math.max(0, +pt[1] || 0);
            if (pi === 0) cg.gain.setValueAtTime(gv, tt);
            else cg.gain.linearRampToValueAtTime(gv, tt);
          }
          addPan(cg, (+s.fp || 0) / 100);
          try { _viralScheduleCues(off, anim, T0 - r.from, r.from, r.from + r.dur, cg); } catch (e) {}
        }
      }
    }
    return await off.startRendering();
  }

  AM.hasSceneAudio = hasSceneAudio;
  AM.audioBufferToWav = audioBufferToWav;
  AM.renderOfflineMix = renderOfflineMix;
  window.__renderAudioMix = renderOfflineMix;
})();
