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

  /* ---------------- Multi-clip sound layers (queue 14 / post-57 C3) ----------------
     A track owns a list of cues in `scene.audioCues[key]`. Each cue is one placed sound clip:
     { id, name, srcKey|src, start (scene sec), offset (source sec), dur (0 = to source end),
       gain, fadeIn, fadeOut, pan, muted, sync, stopTarget, keys:[{t,v}], panKeys:[{t,v}] }
     Keys are relative to the cue's placed start. Stop cues have sync:'stop' and either
     stopTarget (a cue id on the same track) or empty stopTarget (stop all earlier cues).
     Legacy single-clip scene fields (auD/d1/dSync...) migrate to a one-cue list. */

  const LEGACY_KEYS = {
    d: { data: 'auD', dur: 'auDur', delay: 'd1', name: 'auName', id: 'auId', sync: 'dSync', vol: 'dv', muted: 'dm', pan: 'dp' },
    m: { data: 'au2D', dur: 'au2Dur', delay: 'd2', name: 'au2Name', id: 'au2Id', sync: 'mSync', vol: 'mv', muted: 'mm', pan: 'mpan' },
    f: { data: 'au3D', dur: 'au3Dur', delay: 'd3', name: 'au3Name', id: 'au3Id', sync: 'fSync', vol: 'fv', muted: 'fm', pan: 'fp' }
  };

  function normCueKeys(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const k of list) {
      if (!k) continue;
      const t = +k.t, v = +k.v;
      if (!Number.isFinite(t) || t < 0 || !Number.isFinite(v)) continue;
      out.push({ t: Math.round(t * 1e6) / 1e6, v: v });
    }
    out.sort(function (a, b) { return a.t - b.t; });
    const ded = [];
    for (const k of out) {
      if (ded.length && Math.abs(ded[ded.length - 1].t - k.t) < 1e-6) ded[ded.length - 1] = k;
      else ded.push(k);
    }
    return ded;
  }

  /* Sample a sorted key list [{t,v}] at time t (linear between keys, holds first/last). */
  function sampleKeys(keys, t, fallback) {
    const fb = fallback == null ? 1 : +fallback;
    if (!Array.isArray(keys) || !keys.length) return fb;
    const tt = +t;
    if (!Number.isFinite(tt)) return fb;
    if (tt <= keys[0].t) return keys[0].v;
    const last = keys[keys.length - 1];
    if (tt >= last.t) return last.v;
    for (let i = 1; i < keys.length; i++) {
      if (tt <= keys[i].t) {
        const a = keys[i - 1], b = keys[i];
        const dt = b.t - a.t;
        if (dt <= 1e-9) return b.v;
        return a.v + (b.v - a.v) * ((tt - a.t) / dt);
      }
    }
    return last.v;
  }

  function normCue(c, key, idx) {
    if (!c || typeof c !== 'object') return null;
    const start = pos(c.start);
    let gain = c.gain == null ? 1 : num(c.gain, 1);
    if (gain > 1.5) gain = gain / 100; // tolerate legacy 0..100 clip gains
    const out = {
      id: String(c.id || ''),
      name: String(c.name || ''),
      start: start,
      offset: pos(c.offset != null ? c.offset : c.trimIn),
      dur: pos(c.dur),
      gain: Math.max(0, gain),
      fadeIn: pos(c.fadeIn != null ? c.fadeIn : c.fadeInSec),
      fadeOut: pos(c.fadeOut != null ? c.fadeOut : c.fadeOutSec),
      pan: Math.max(-1, Math.min(1, num(c.pan, 0))),
      muted: !!c.muted,
      loop: !!c.loop
    };
    if (typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color)) out.color = c.color;
    if (!out.id) out.id = (key || 'd') + '-' + (idx || 0) + '-' + Math.round(start * 1000);
    if (c.sync != null && c.sync !== '') out.sync = normSync(c.sync);
    if (typeof c.srcKey === 'string' && c.srcKey) out.srcKey = c.srcKey;
    if (typeof c.src === 'string' && c.src) out.src = c.src;
    if (typeof c.d === 'string' && c.d && !out.src) out.src = c.d;
    if (c.sourceDur != null && +c.sourceDur > 0) out.sourceDur = +c.sourceDur;
    if (c.stopTarget != null && c.stopTarget !== '') out.stopTarget = String(c.stopTarget);
    const keys = normCueKeys(c.keys);
    if (keys.length) out.keys = keys.map(function (k) { return { t: k.t, v: Math.max(0, k.v) }; });
    const panKeys = normCueKeys(c.panKeys);
    if (panKeys.length) out.panKeys = panKeys.map(function (k) { return { t: k.t, v: Math.max(-1, Math.min(1, k.v)) }; });
    return out;
  }

  function normCueList(list, key) {
    if (!Array.isArray(list)) return [];
    const out = [];
    const used = {};
    for (let i = 0; i < list.length; i++) {
      const c = normCue(list[i], key || 'd', i);
      if (!c) continue;
      let id = c.id;
      if (used[id]) {
        let n = 2;
        while (used[id + '-' + n]) n++;
        id = id + '-' + n;
        c.id = id;
      }
      used[id] = true;
      out.push(c);
    }
    return out;
  }

  function normCueBank(box) {
    const out = {};
    if (!box || typeof box !== 'object') return out;
    for (const k of KEYS) {
      if (Array.isArray(box[k])) out[k] = normCueList(box[k], k);
    }
    return out;
  }

  /* Migrate a legacy single-clip track to one normalized cue (null if no clip). */
  function legacyCue(scene, key) {
    const L = LEGACY_KEYS[key];
    if (!scene || !L || !scene[L.data]) return null;
    const tr = normAmix(scene.amix)[key];
    const durMeta = pos(scene[L.dur]);
    const dur = durMeta > 0 ? Math.max(0, durMeta - tr.ti - tr.to) : 0;
    const cue = {
      id: 'legacy-' + key,
      name: scene[L.name] || (key === 'd' ? 'Dialogue' : key === 'm' ? 'Music' : 'Effects'),
      start: 0,
      offset: tr.ti,
      dur: dur,
      gain: 1,
      fadeIn: tr.fi,
      fadeOut: tr.fo,
      pan: 0,
      muted: false,
      srcKey: L.data,
      sync: normSync(scene[L.sync]),
      sourceDur: durMeta
    };
    return normCue(cue, key, 0);
  }

  /* Cue list for a track: explicit scene.audioCues[key] wins, else migrated legacy clip. */
  function sceneCues(scene, key) {
    if (!scene) return [];
    const box = scene.audioCues && typeof scene.audioCues === 'object' ? scene.audioCues : null;
    if (box && Array.isArray(box[key])) return normCueList(box[key], key);
    const lg = legacyCue(scene, key);
    return lg ? [lg] : [];
  }

  /* Resolve stop cues: each stop cue truncates its target cue (by id) or every earlier cue
     on the track when stopTarget is empty. Returns audible (non-stop) items with stopAt / stoppedBy. */
  function resolveCues(cues, key) {
    const list = normCueList(cues || [], key || 'd');
    const items = list.map(function (c) { return { cue: c, stopAt: null, stoppedBy: null }; });
    const byId = {};
    for (const it of items) byId[it.cue.id] = it;
    const ordered = items.slice().sort(function (a, b) { return a.cue.start - b.cue.start; });
    for (const it of ordered) {
      if (it.cue.sync !== 'stop') continue;
      const stopAt = it.cue.start;
      if (it.cue.stopTarget) {
        const target = byId[it.cue.stopTarget];
        if (target && target !== it && target.cue.sync !== 'stop' && target.cue.start <= stopAt + 1e-9) {
          if (target.stopAt == null || stopAt < target.stopAt) { target.stopAt = stopAt; target.stoppedBy = it.cue.id; }
        }
      } else {
        for (const prev of ordered) {
          if (prev === it) break;
          if (prev.cue.sync === 'stop') continue;
          if (prev.cue.start <= stopAt + 1e-9) {
            if (prev.stopAt == null || stopAt < prev.stopAt) { prev.stopAt = stopAt; prev.stoppedBy = it.cue.id; }
          }
        }
      }
    }
    return {
      items: items.filter(function (it) { return it.cue.sync !== 'stop'; }),
      stops: items.filter(function (it) { return it.cue.sync === 'stop'; }),
      all: items
    };
  }

  /* Plan a single cue clip. o = {key, amix, muted, vol, trackVol, delay, sourceDur, sceneDur,
     afIn, afOut, stopAt, stoppedBy}. Placement starts at delay + cue.start; cue.offset is the
     source head; cue.dur limits the source window (0 = to source end); keys are relative to start. */
  function cuePlan(cue, o) {
    o = o || {};
    const c = (cue && typeof cue === 'object' && cue.id != null && cue.pan != null) ? cue : normCue(cue, o.key, 0);
    if (!c) return null;
    const key = KEYS.indexOf(o.key) >= 0 ? o.key : 'd';
    const amix = normAmix(o.amix);
    const tr = amix[key];
    const muted = !!(o.muted || c.muted);
    const aud = audible(amix, key, muted);
    const trackVol = Math.max(0, num(o.trackVol == null ? 1 : o.trackVol, 1));
    const vol = Math.max(0, num(o.vol, 1)) * trackVol * Math.max(0, num(c.gain, 1));
    const delay = pos(o.delay);
    const sceneDur = pos(o.sceneDur);
    const afIn = pos(o.afIn);
    const afOut = pos(o.afOut);
    const sourceDur = pos(o.sourceDur != null ? o.sourceDur : (c.sourceDur != null ? c.sourceDur : 0));
    const start = delay + c.start;
    let avail = sourceDur > 0 ? Math.max(0, sourceDur - c.offset) : 0;
    let len = c.dur > 0 ? Math.min(c.dur, avail) : avail;
    let end = start + len;
    if (sceneDur > 0) end = Math.min(end, sceneDur);
    if (o.stopAt != null && Number.isFinite(+o.stopAt)) end = Math.min(end, +o.stopAt);
    const empty = !(sourceDur > 0) || !(end > start + 1e-9);
    const span = Math.max(0, end - start);
    const fi = Math.min(pos(c.fadeIn), span);
    const fo = Math.min(pos(c.fadeOut), Math.max(0, span - fi));
    return {
      key: key,
      cueId: c.id,
      isCue: true,
      sync: c.sync || null,
      audible: aud && !empty,
      muted: muted,
      empty: empty,
      vol: vol,
      delay: start - c.offset,
      start: start,
      end: end,
      sceneDur: sceneDur,
      afIn: afIn,
      afOut: afOut,
      ti: c.offset,
      to: 0,
      fi: fi,
      fo: fo,
      solo: tr.solo,
      sourceDur: sourceDur,
      anySolo: anySolo(amix),
      pan: Math.max(-1, Math.min(1, num(c.pan, 0))),
      loop: !!c.loop,
      color: c.color || null,
      keys: Array.isArray(c.keys) && c.keys.length ? c.keys.slice() : null,
      panKeys: Array.isArray(c.panKeys) && c.panKeys.length ? c.panKeys.slice() : null,
      stoppedBy: o.stoppedBy || null
    };
  }

  /* Plan every cue on a track (stop markers resolved). o = {key, cues, amix, muted, vol, delay,
     sourceDur, sourceDurFor(cue), sceneDur, afIn, afOut, mode}. Returns [{id, cue, plan, mode, stoppedBy}]. */
  function planCues(o) {
    o = o || {};
    const key = KEYS.indexOf(o.key) >= 0 ? o.key : 'd';
    const pool = normCueList(o.cues || [], key);
    const res = resolveCues(pool, key);
    const delay = pos(o.delay);
    const out = [];
    for (const it of res.items) {
      const c = it.cue;
      let srcDur = null;
      if (typeof o.sourceDurFor === 'function') {
        try { srcDur = o.sourceDurFor(c); } catch (e) { srcDur = null; }
      }
      if (srcDur == null || !(srcDur > 0)) srcDur = o.sourceDur != null ? o.sourceDur : (c.sourceDur || 0);
      const stopAt = it.stopAt != null ? delay + it.stopAt : null;
      const mode = c.sync || (o.mode != null ? normSync(o.mode) : 'stream');
      if (c.loop && srcDur > 0 && srcDur > c.offset) {
        // Loop cue (C4): repeat the source window across scene end / Stop target / clip dur.
        const avail = Math.max(1e-6, srcDur - c.offset);
        const startScene0 = delay + c.start;
        const sceneEnd = o.sceneDur > 0 ? o.sceneDur : Infinity;
        const stopT = stopAt != null ? stopAt : Infinity;
        const durLimit = c.dur > 0 ? startScene0 + c.dur : Infinity;
        const endLimit = Math.min(sceneEnd, stopT, durLimit);
        let rep = 0;
        for (; rep < 256; rep++) {
          const synthStart = c.start + rep * avail;
          if (delay + synthStart >= endLimit - 1e-9) break;
          const remaining = endLimit - (delay + synthStart);
          const synthDur = (Number.isFinite(remaining) && remaining < avail) ? Math.max(0, remaining) : 0;
          const synth = Object.assign({}, c, { id: c.id, start: synthStart, loop: false, dur: synthDur });
          const p2 = cuePlan(synth, {
            key: key, amix: o.amix, muted: o.muted, vol: o.vol, trackVol: o.trackVol,
            delay: delay, sourceDur: srcDur, sceneDur: o.sceneDur, afIn: o.afIn, afOut: o.afOut,
            stopAt: stopAt, stoppedBy: it.stoppedBy
          });
          if (!p2 || p2.empty || p2.end <= p2.start + 1e-9) break;
          out.push({ id: c.id, cue: synth, plan: p2, mode: mode, stoppedBy: it.stoppedBy, loopIndex: rep, loopOf: c });
          if (delay + synthStart + avail >= endLimit - 1e-6) break;
        }
        continue;
      }
      const plan = cuePlan(c, {
        key: key, amix: o.amix, muted: o.muted, vol: o.vol, trackVol: o.trackVol,
        delay: delay, sourceDur: srcDur, sceneDur: o.sceneDur, afIn: o.afIn, afOut: o.afOut,
        stopAt: stopAt, stoppedBy: it.stoppedBy
      });
      if (!plan) continue;
      out.push({ id: c.id, cue: c, plan: plan, mode: mode, stoppedBy: it.stoppedBy });
    }
    return out;
  }

  /* Update one cue in a list by id (never mutates input; returns {list, cue} or null). */
  function patchCueList(list, id, patch, key) {
    const l = normCueList(list || [], key || 'd');
    const i = l.findIndex(function (c) { return c.id === id; });
    if (i < 0) return null;
    const merged = Object.assign({}, l[i], patch || {});
    if (patch && patch.sync === null) delete merged.sync;
    if (patch && patch.stopTarget === null) delete merged.stopTarget;
    if (patch && patch.color === null) delete merged.color;
    const n = normCue(merged, key || 'd', i);
    if (!n) return null;
    l[i] = n;
    return { list: l, cue: n };
  }

  function removeCueFromList(list, id, key) {
    return normCueList(list || [], key || 'd').filter(function (c) { return c.id !== id; });
  }

  /* ---------------- Compact HTML audio payload helpers (post-57 C5) ----------------
     Downsample + downmix + quantise a rendered mix into a small PCM WAV payload for
     embedding in standalone HTML exports. Defaults: 16 kHz mono 8-bit unsigned PCM
     (about 16 KB/s vs 192 KB/s for 48 kHz stereo 16-bit = 12x smaller). */
  function formatAudioBytes(n) {
    n = Math.max(0, +n || 0);
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
    if (n >= 1024) return Math.round(n / 1024) + ' KB';
    return Math.round(n) + ' B';
  }

  function encodeCompactWav(buffer, opts) {
    opts = opts || {};
    if (!buffer || typeof buffer.getChannelData !== 'function') return new Uint8Array(0);
    const targetRate = Math.max(8000, Math.min(192000, Math.round(+opts.sampleRate || 16000)));
    const bits = +opts.bits === 16 ? 16 : 8;
    const channels = Math.min(2, Math.max(1, Math.round(+opts.channels || 1)));
    const inRate = Math.max(1, +buffer.sampleRate || 48000);
    const inLen = Math.max(0, buffer.length | 0);
    const inCh = Math.min(2, Math.max(1, buffer.numberOfChannels || 1));
    const outLen = Math.max(0, Math.round(inLen * targetRate / inRate));
    const block = channels * (bits / 8);
    const dataLen = outLen * block;
    const ab = new ArrayBuffer(44 + dataLen);
    const v = new DataView(ab);
    const ws = function (off, str) { for (let i = 0; i < str.length; i++) v.setUint8(off + i, str.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + dataLen, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, channels, true);
    v.setUint32(24, targetRate, true); v.setUint32(28, targetRate * block, true);
    v.setUint16(32, block, true); v.setUint16(34, bits, true);
    ws(36, 'data'); v.setUint32(40, dataLen, true);
    const src = [];
    for (let c = 0; c < inCh; c++) src.push(buffer.getChannelData(c));
    const outCh = [];
    for (let c = 0; c < channels; c++) outCh.push(new Float32Array(outLen));
    if (outLen > 0 && inLen > 0) {
      const scale = inRate / targetRate;
      for (let i = 0; i < outLen; i++) {
        const a = Math.min(inLen - 1, Math.floor(i * scale));
        let b = Math.min(inLen, Math.max(a + 1, Math.floor((i + 1) * scale)));
        if (b <= a) b = a + 1;
        const n = b - a;
        for (let c = 0; c < channels; c++) {
          const sc = src[Math.min(c, inCh - 1)];
          let acc = 0;
          if (inCh === 1 || channels > 1) {
            for (let j = a; j < b; j++) acc += sc[j] || 0;
          } else {
            const other = src[1];
            for (let j = a; j < b; j++) acc += ((sc[j] || 0) + (other[j] || 0)) * 0.5;
          }
          outCh[c][i] = Math.max(-1, Math.min(1, acc / n));
        }
      }
    }
    let o = 44;
    for (let i = 0; i < outLen; i++) {
      for (let c = 0; c < channels; c++) {
        const val = outCh[c][i] || 0;
        if (bits === 16) {
          v.setInt16(o, val < 0 ? val * 0x8000 : val * 0x7FFF, true); o += 2;
        } else {
          v.setUint8(o, Math.max(0, Math.min(255, Math.round(val * 127 + 128)))); o += 1;
        }
      }
    }
    return new Uint8Array(ab);
  }

  function audioPayloadWarning(rawBytes, compactBytes, compact) {
    const raw = Math.max(0, +rawBytes || 0);
    const est = Math.max(0, +compactBytes || 0) || Math.round(raw / 12);
    const MB = 1024 * 1024;
    if (compact) {
      if (est > 4 * MB) return 'Compact audio payload is still ' + formatAudioBytes(est) + ' (long export); consider trimming the range.';
      return '';
    }
    if (raw > 512 * 1024) {
      return 'Uncompressed audio payload is ' + formatAudioBytes(raw) + ' (Compact audio would be about '
        + formatAudioBytes(est) + '). Enable Compact audio in the Export menu to shrink the HTML file.';
    }
    return '';
  }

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
    if (Array.isArray(p.keys) && p.keys.length) g *= Math.max(0, sampleKeys(p.keys, t - p.start, 1));
    return Math.max(0, g);
  }

  /* Effective pan at scene time t for a cue plan (base p.pan plus optional panKeys automation). */
  function panAt(p, t) {
    if (!p) return 0;
    const base = Math.max(-1, Math.min(1, num(p.pan, 0)));
    if (Array.isArray(p.panKeys) && p.panKeys.length) {
      return Math.max(-1, Math.min(1, sampleKeys(p.panKeys, (+t) - p.start, base)));
    }
    return base;
  }

  /* Pan breakpoints (scene time, pan) over [from, to] included in the plan window. */
  function panPoints(p, from, to) {
    if (!p || !Array.isArray(p.panKeys) || !p.panKeys.length) return [];
    const f = Math.max(0, num(from, 0));
    const tt = Number.isFinite(+to) ? +to : (p.sceneDur > 0 ? p.sceneDur : p.end);
    const a = Math.max(p.start, f);
    const b = Math.min(p.end, tt);
    if (!(b >= a - 1e-9)) return [];
    const pts = [a, b];
    for (const k of p.panKeys) {
      const kt = p.start + k.t;
      if (kt > a + 1e-9 && kt < b - 1e-9) pts.push(kt);
    }
    pts.sort(function (x, y) { return x - y; });
    const uniq = [];
    for (const t of pts) {
      if (!uniq.length || t - uniq[uniq.length - 1] > 1e-6) uniq.push(t);
    }
    return uniq.map(function (t) { return [Math.round(t * 1e6) / 1e6, Math.round(panAt(p, t) * 1e6) / 1e6]; });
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
    if (Array.isArray(p.keys) && p.keys.length) {
      for (const k of p.keys) push(p.start + k.t);
    }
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
    panAt: panAt,
    panPoints: panPoints,
    sampleKeys: sampleKeys,
    normCueKeys: normCueKeys,
    normCue: normCue,
    normCueList: normCueList,
    normCueBank: normCueBank,
    legacyCue: legacyCue,
    sceneCues: sceneCues,
    resolveCues: resolveCues,
    cuePlan: cuePlan,
    planCues: planCues,
    patchCueList: patchCueList,
    removeCueFromList: removeCueFromList,
    encodeCompactWav: encodeCompactWav,
    audioPayloadWarning: audioPayloadWarning,
    formatAudioBytes: formatAudioBytes,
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

  /* ---------------- C4: multi-clip waveform editor, per-clip properties, audition options ---------------- */
  const TRACK_COLOR = { d: '#4fb0ff', m: '#7ee787', f: '#ffb86b' };
  const LEGACY_DATA = { d: 'auD', m: 'au2D', f: 'au3D' };
  const LEGACY_DUR = { d: 'auDur', m: 'au2Dur', f: 'au3Dur' };
  let selCue = window.__selCue = window.__selCue || { key: 'd', id: null };
  function S() {
    if (!window.__selCue || typeof window.__selCue !== 'object') window.__selCue = { key: 'd', id: null };
    if (window.__selCue !== selCue) selCue = window.__selCue;
    return selCue;
  }

  function ensureCueBank(s, k) {
    if (!s) return [];
    if (!s.audioCues || typeof s.audioCues !== 'object') s.audioCues = {};
    if (!Array.isArray(s.audioCues[k])) s.audioCues[k] = AM.sceneCues(s, k);
    else s.audioCues[k] = AM.normCueList(s.audioCues[k], k);
    return s.audioCues[k];
  }
  function writeCues(s, k, list) {
    if (!s) return;
    if (!s.audioCues || typeof s.audioCues !== 'object') s.audioCues = {};
    s.audioCues[k] = AM.normCueList(list || [], k);
  }
  function uniqueCueId(list, base) {
    let id = base || 'cue', n = 2;
    while (list.some(function (c) { return c.id === id; })) id = (base || 'cue') + '-' + (n++);
    return id;
  }
  function playheadSec() {
    try { if (typeof tOf === 'function' && typeof cur !== 'undefined') return Math.max(0, +tOf(cur.f) || 0); } catch (_) {}
    return 0;
  }
  function snapSec(sec) {
    try {
      const s = currentScene();
      const fps = (+$('fps').value) || (s && s.fps) || 12;
      const fl = (s && s.frames) || (typeof frames !== 'undefined' ? frames : []) || [];
      sec = Math.max(0, +sec || 0);
      let t = 0, best = 0, bd = Infinity;
      for (let i = 0; i < fl.length; i++) {
        if (Math.abs(t - sec) < bd) { bd = Math.abs(t - sec); best = t; }
        t += (+fl[i].h || 1) / fps;
      }
      if (Math.abs(t - sec) < bd) best = t;
      return best;
    } catch (_) { return Math.max(0, +sec || 0); }
  }
  function cueDelay(s, k) { return k === 'd' ? (+s.d1 || 0) : k === 'm' ? (+s.d2 || 0) : (+s.d3 || 0); }
  function cueVisualEnd(s, k, c, totalDur) {
    const delay = cueDelay(s, k);
    const start = delay + (+c.start || 0);
    if (c.sync === 'stop') return start;
    if (c.loop) return Math.max(start, totalDur);
    const srcDur = (+(c.sourceDur || 0)) || (+(s[LEGACY_DUR[k]] || 0)) || 0;
    const len = c.dur > 0 ? c.dur : (srcDur > 0 ? Math.max(0, srcDur - (+c.offset || 0)) : 0);
    const end = len > 0 ? start + len : Math.max(start, totalDur);
    return Math.min(Math.max(start, totalDur), end);
  }
  function sceneTotalSec() {
    try {
      const s = currentScene();
      const fl = (s && s.frames) || (typeof frames !== 'undefined' ? frames : []) || [];
      const fps = (+$('fps').value) || (s && s.fps) || 12;
      return fl.reduce(function (a, f) { return a + ((+f.h || 1) / fps); }, 0);
    } catch (_) { return 0; }
  }
  function cueEditorBlocked() {
    if (window.__procBlock && window.__procBlock()) {
      try { if (typeof flash === 'function') flash('Clips editor is unavailable in procedural scenes'); } catch (_) {}
      return true;
    }
    return false;
  }
  function commitCueUI(msg) {
    try { if (typeof save === 'function') save(); } catch (_) {}
    try { if (typeof drawWave === 'function') drawWave(); } catch (_) {}
    if (msg && typeof flash === 'function') flash(msg);
  }
  function setField(id, prop, val) {
    const el = $(id);
    if (!el || document.activeElement === el) return;
    if (el[prop] !== val) el[prop] = val;
  }
  function setSelectOptions(sel, opts, value) {
    const sig = opts.map(function (o) { return o.value + '\u0001' + o.label; }).join('\u0002');
    if (sel.dataset.cueSig !== sig) {
      sel.innerHTML = opts.map(function (o) {
        const esc = String(o.label).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        return '<option value="' + String(o.value).replace(/"/g, '&quot;') + '">' + esc + '</option>';
      }).join('');
      sel.dataset.cueSig = sig;
    }
    sel.value = value == null ? '' : String(value);
  }
  function syncCuePanel() {
    const s = currentScene();
    const trackEl = $('cueTrack'), selEl = $('cueSel');
    if (!s || !trackEl || !selEl) return;
    if (['d', 'm', 'f'].indexOf(trackEl.value) < 0) trackEl.value = 'd';
    const k = trackEl.value;
    if (S().key !== k) { S().key = k; S().id = null; }
    const cues = AM.sceneCues(s, k);
    if (!cues.some(function (c) { return c.id === S().id; })) S().id = null;
    const opts = [{ value: '', label: '? clip ?' }].concat(cues.map(function (c) {
      const tag = c.sync === 'stop' ? 'STOP' : 'clip';
      return { value: c.id, label: '[' + tag + '] ' + (c.name || c.id) + ' @' + (+c.start || 0).toFixed(2) + 's' };
    }));
    setSelectOptions(selEl, opts, S().id || '');
    const c = cues.find(function (x) { return x.id === S().id; }) || null;
    if (c) {
      setField('cueName', 'value', c.name || '');
      setField('cueStart', 'value', String(c.start || 0));
      setField('cueOffset', 'value', String(c.offset || 0));
      setField('cueDur', 'value', String(c.dur || 0));
      setField('cueGain', 'value', String(c.gain == null ? 1 : c.gain));
      setField('cueFi', 'value', String(c.fadeIn || 0));
      setField('cueFo', 'value', String(c.fadeOut || 0));
      setField('cuePan', 'value', String(c.pan || 0));
      setField('cueSync', 'value', c.sync || '');
      setField('cueLoop', 'checked', !!c.loop);
      setField('cueMute', 'checked', !!c.muted);
      setField('cueColor', 'value', c.color || TRACK_COLOR[k]);
      const info = $('cueInfo');
      if (info) info.textContent = c.sync === 'stop'
        ? ('Stop marker' + (c.stopTarget ? (' -> ' + c.stopTarget) : ' (all earlier)'))
        : ((c.keys && c.keys.length ? c.keys.length + ' gain key(s)' : 'no keys') + (c.loop ? ' \u00b7 loop' : ''));
      const stop = c.sync === 'stop';
      ['cueOffset', 'cueGain', 'cueFi', 'cueFo', 'cuePan', 'cueLoop', 'cueKeyAdd', 'cueKeyDel'].forEach(function (id) {
        const el = $(id); if (el) el.disabled = stop;
      });
    } else {
      const info = $('cueInfo'); if (info) info.textContent = '';
      ['cueOffset', 'cueGain', 'cueFi', 'cueFo', 'cuePan', 'cueLoop', 'cueKeyAdd', 'cueKeyDel'].forEach(function (id) {
        const el = $(id); if (el) el.disabled = true;
      });
    }
  }
  function selectCue(key, id, silent) {
    if (key && ['d', 'm', 'f'].indexOf(key) >= 0) {
      S().key = key;
      const tr = $('cueTrack'); if (tr) tr.value = key;
    }
    S().id = id || null;
    syncCuePanel();
    if (!silent) { try { if (typeof drawWave === 'function') drawWave(); } catch (_) {} }
  }
  window.__selCue = S();
  window.__cueSelect = selectCue;
  window.__syncCuePanel = syncCuePanel;

  function editableSelectedCue() {
    const s = currentScene();
    if (!s || !S().id) return null;
    const k = S().key;
    const list = ensureCueBank(s, k);
    const c = list.find(function (x) { return x.id === S().id; }) || null;
    return c ? { s: s, k: k, list: list, cue: c } : null;
  }
  function readCueFieldsAndApply() {
    const ctx = editableSelectedCue();
    if (!ctx) return null;
    const patch = {
      name: $('cueName') ? $('cueName').value : ctx.cue.name,
      start: Math.max(0, +($('cueStart') ? $('cueStart').value : ctx.cue.start) || 0),
      offset: Math.max(0, +($('cueOffset') ? $('cueOffset').value : ctx.cue.offset) || 0),
      dur: Math.max(0, +($('cueDur') ? $('cueDur').value : ctx.cue.dur) || 0),
      gain: Math.max(0, +($('cueGain') ? $('cueGain').value : ctx.cue.gain) || 0),
      fadeIn: Math.max(0, +($('cueFi') ? $('cueFi').value : ctx.cue.fadeIn) || 0),
      fadeOut: Math.max(0, +($('cueFo') ? $('cueFo').value : ctx.cue.fadeOut) || 0),
      pan: Math.max(-1, Math.min(1, +($('cuePan') ? $('cuePan').value : ctx.cue.pan) || 0)),
      muted: !!($('cueMute') && $('cueMute').checked),
      loop: !!($('cueLoop') && $('cueLoop').checked),
      sync: ($('cueSync') && $('cueSync').value) ? $('cueSync').value : null
    };
    if ($('cueColor') && /^#[0-9a-fA-F]{6}$/.test($('cueColor').value)) patch.color = $('cueColor').value;
    if (ctx.cue.sync === 'stop') {
      // Stop markers only expose name/start/sync/color meaningfully.
      delete patch.offset; delete patch.dur; delete patch.gain; delete patch.fadeIn; delete patch.fadeOut; delete patch.pan; delete patch.loop;
    }
    const r = AM.patchCueList(ctx.list, ctx.cue.id, patch, ctx.k);
    if (!r) return null;
    writeCues(ctx.s, ctx.k, r.list);
    return r.cue;
  }
  function addCueFromSource() {
    const s = currentScene(); if (!s) return;
    const k = S().key;
    const list = ensureCueBank(s, k);
    let srcKey = '', src = '', sourceDur = 0, name = 'Clip ' + (list.length + 1);
    const sel = list.find(function (x) { return x.id === S().id; });
    if (sel && sel.sync !== 'stop' && (sel.src || sel.srcKey)) {
      src = sel.src || ''; srcKey = sel.srcKey || ''; sourceDur = sel.sourceDur || 0;
    }
    if (!src && !srcKey) {
      const dataField = LEGACY_DATA[k];
      if (s[dataField]) { srcKey = dataField; sourceDur = +(s[LEGACY_DUR[k]] || 0) || 0; }
    }
    if (!src && !srcKey) {
      for (let i = list.length - 1; i >= 0; i--) {
        const c0 = list[i];
        if (c0 && c0.sync !== 'stop' && (c0.src || c0.srcKey)) { src = c0.src || ''; srcKey = c0.srcKey || ''; sourceDur = c0.sourceDur || 0; break; }
      }
    }
    if (!src && !srcKey) {
      if (typeof flash === 'function') flash('Import audio on this track first');
      return;
    }
    const cue = {
      id: uniqueCueId(list, k + '-clip-' + Math.round(snapSec(playheadSec()) * 1000)),
      name: name, start: snapSec(playheadSec()), offset: 0, dur: 0, gain: 1, fadeIn: 0, fadeOut: 0,
      pan: 0, muted: false, loop: false, color: TRACK_COLOR[k]
    };
    if (src) cue.src = src; else cue.srcKey = srcKey;
    if (sourceDur > 0) cue.sourceDur = sourceDur;
    list.push(cue);
    writeCues(s, k, list);
    S().id = cue.id;
    commitCueUI('Added clip on ' + (k === 'f' ? 'FX' : k.toUpperCase()) + ' track');
    syncCuePanel();
  }
  function duplicateSelectedCue() {
    const ctx = editableSelectedCue(); if (!ctx) return;
    const c = ctx.cue;
    const copy = JSON.parse(JSON.stringify(c));
    copy.id = uniqueCueId(ctx.list, (c.id || ctx.k) + '-copy');
    copy.start = snapSec((+c.start || 0) + (c.sync === 'stop' ? 0.25 : Math.max(0.25, Math.min(c.dur > 0 ? c.dur : 1, 2))));
    copy.name = (c.name || 'Clip') + ' copy';
    ctx.list.push(copy);
    writeCues(ctx.s, ctx.k, ctx.list);
    S().id = copy.id;
    commitCueUI('Duplicated clip');
    syncCuePanel();
  }
  function deleteSelectedCue() {
    const ctx = editableSelectedCue(); if (!ctx) return;
    const next = AM.removeCueFromList(ctx.list, ctx.cue.id, ctx.k);
    writeCues(ctx.s, ctx.k, next);
    S().id = null;
    commitCueUI('Deleted clip');
    syncCuePanel();
  }
  function addStopMarker() {
    const s = currentScene(); if (!s) return;
    const k = S().key;
    const list = ensureCueBank(s, k);
    const curSel = list.find(function (x) { return x.id === S().id; });
    const target = (curSel && curSel.sync !== 'stop') ? curSel.id : '';
    const t = snapSec(playheadSec());
    const cue = {
      id: uniqueCueId(list, 'stop-' + Math.round(t * 1000)),
      name: target ? ('Stop ' + (curSel.name || target)) : 'Stop all',
      start: t, offset: 0, dur: 0, gain: 1, fadeIn: 0, fadeOut: 0, pan: 0, muted: false,
      loop: false, sync: 'stop', color: '#ff6b6b'
    };
    if (target) cue.stopTarget = target;
    list.push(cue);
    writeCues(s, k, list);
    S().id = cue.id;
    commitCueUI('Added Stop marker' + (target ? (' targeting ' + target) : ' (all earlier clips)'));
    syncCuePanel();
  }
  function cueKeyAdd() {
    const ctx = editableSelectedCue(); if (!ctx || ctx.cue.sync === 'stop') return;
    const c = ctx.cue;
    const rel = Math.max(0, playheadSec() - (cueDelay(ctx.s, ctx.k) + (+c.start || 0)));
    const keys = Array.isArray(c.keys) ? c.keys.slice() : [];
    const val = Math.max(0, +($('cueGain') ? $('cueGain').value : c.gain) || 0);
    const at = keys.findIndex(function (kk) { return Math.abs(kk.t - rel) < 0.04; });
    if (at >= 0) keys[at] = { t: keys[at].t, v: val };
    else keys.push({ t: Math.round(rel * 1000) / 1000, v: val });
    keys.sort(function (a, b) { return a.t - b.t; });
    const r = AM.patchCueList(ctx.list, c.id, { keys: keys }, ctx.k);
    if (r) { writeCues(ctx.s, ctx.k, r.list); commitCueUI('Gain key set at ' + rel.toFixed(2) + 's'); syncCuePanel(); }
  }
  function cueKeyDel() {
    const ctx = editableSelectedCue(); if (!ctx || ctx.cue.sync === 'stop') return;
    const c = ctx.cue;
    const keys = Array.isArray(c.keys) ? c.keys.slice() : [];
    if (!keys.length) return;
    const rel = Math.max(0, playheadSec() - (cueDelay(ctx.s, ctx.k) + (+c.start || 0)));
    let bi = 0, bd = Infinity;
    for (let i = 0; i < keys.length; i++) { const d = Math.abs(keys[i].t - rel); if (d < bd) { bd = d; bi = i; } }
    if (bd > 0.35) { if (typeof flash === 'function') flash('No gain key near the playhead'); return; }
    keys.splice(bi, 1);
    const r = AM.patchCueList(ctx.list, c.id, { keys: keys.length ? keys : null }, ctx.k);
    if (r) {
      if (!keys.length) delete r.list.find(function (x) { return x.id === c.id; }).keys;
      writeCues(ctx.s, ctx.k, r.list);
      commitCueUI('Removed gain key');
      syncCuePanel();
    }
  }
  window.__cueHandleDrag = function (h, info) {
    const s = currentScene(); if (!s || !h || !info) return false;
    const k = h.key;
    if (['d', 'm', 'f'].indexOf(k) < 0) return false;
    const list = ensureCueBank(s, k);
    const c = list.find(function (x) { return x.id === h.cueId; });
    if (!c) return false;
    const delay = cueDelay(s, k);
    const total = sceneTotalSec();
    const sec = Math.max(0, Math.min(total, +info.sec || 0));
    const patch = {};
    if (h.kind === 'cueMove') {
      const dxSec = (info.clientX - h.startX) / Math.max(1, info.waveWidth || 1) * Math.max(0.001, total);
      patch.start = Math.max(0, snapSec(delay + (+h.baseStart || 0) + dxSec) - delay);
    } else if (h.kind === 'cueL') {
      const newStart = Math.max(0, snapSec(sec) - delay);
      const oldEnd = delay + (+c.start || 0) + (c.loop ? Math.max(0, total - (delay + (+c.start || 0))) : (c.dur > 0 ? c.dur : Math.max(0.02, (c.sourceDur || total) - (+c.offset || 0) - (+c.start || 0))));
      const endScene = Math.max(delay + newStart + 0.02, delay + (+c.start || 0) + (c.dur > 0 ? c.dur : Math.max(0.02, oldEnd - (delay + (+c.start || 0)))));
      const oldStartScene = delay + (+c.start || 0);
      const oldDur = c.dur > 0 ? c.dur : (c.loop ? Math.max(0, total - oldStartScene) : Math.max(0, (c.sourceDur || total) - (+c.offset || 0)));
      const endLimit = oldStartScene + oldDur;
      const nsStartScene = Math.min(endLimit - 0.02, Math.max(0, snapSec(sec)));
      const delta = nsStartScene - oldStartScene;
      patch.start = Math.max(0, nsStartScene - delay);
      patch.offset = Math.max(0, (+c.offset || 0) + delta);
      patch.dur = c.loop ? 0 : Math.max(0.02, endLimit - nsStartScene);
      if (c.loop) patch.loop = false;
    } else if (h.kind === 'cueR') {
      const startScene = delay + (+c.start || 0);
      const endScene = Math.max(startScene + 0.02, Math.min(total, snapSec(sec)));
      patch.dur = Math.max(0.02, endScene - startScene);
      patch.loop = false;
    } else if (h.kind === 'cueFi') {
      const startScene = delay + (+c.start || 0);
      const len = c.loop ? Math.max(0, total - startScene) : (c.dur > 0 ? c.dur : Math.max(0, (c.sourceDur || total) - (+c.offset || 0)));
      patch.fadeIn = Math.max(0, Math.min(len, sec - startScene));
    } else if (h.kind === 'cueFo') {
      const startScene = delay + (+c.start || 0);
      const len = c.loop ? Math.max(0, total - startScene) : (c.dur > 0 ? c.dur : Math.max(0, (c.sourceDur || total) - (+c.offset || 0)));
      const endScene = startScene + len;
      patch.fadeOut = Math.max(0, Math.min(len, endScene - sec));
    } else if (h.kind === 'cueKey') {
      const keys = Array.isArray(c.keys) ? c.keys.slice() : [];
      if (h.index < 0 || h.index >= keys.length) return false;
      const startScene = delay + (+c.start || 0);
      const rel = Math.max(0, Math.max(0, sec - startScene));
      const gy = Math.max(0, Math.min(1.5, ((h.rowTop + h.rowH - (info.y || 0)) / Math.max(1, h.rowH)) * 1.5));
      keys[h.index] = { t: Math.round(rel * 1000) / 1000, v: Math.round(gy * 1000) / 1000 };
      keys.sort(function (a, b) { return a.t - b.t; });
      patch.keys = keys;
    } else return false;
    const r = AM.patchCueList(list, c.id, patch, k);
    if (!r) return false;
    writeCues(s, k, r.list);
    if (S().id !== c.id || S().key !== k) { S().key = k; S().id = c.id; }
    return true;
  };
  window.__cueBodyPick = function (e) {
    const rects = window.__cueRects || [];
    const wave = $('wave'); if (!wave) return null;
    const r = wave.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    for (let i = rects.length - 1; i >= 0; i--) {
      const q = rects[i];
      if (x >= q.x0 - 2 && x <= q.x1 + 2 && y >= q.y0 && y <= q.y1) return q;
    }
    return null;
  };

  function syncAuditionSceneUI() {
    const s = currentScene(); if (!s) return;
    const f = $('audFollowTimeline'); if (f && document.activeElement !== f) f.checked = !!s.audFollow;
    const ex = (s.audExclude && typeof s.audExclude === 'object') ? s.audExclude : {};
    const setEx = function (id, v) { const el = $(id); if (el && document.activeElement !== el) el.checked = !!v; };
    setEx('audExD', ex.d); setEx('audExM', ex.m); setEx('audExF', ex.f);
  }
  window.__syncAuditionSceneUI = syncAuditionSceneUI;

  function bindCueUI() {
    const bind = function (id, ev, fn) {
      const el = $(id); if (!el || el.dataset.cueBound === '1') return;
      el.dataset.cueBound = '1';
      el.addEventListener(ev, function (e) { if (cueEditorBlocked()) { syncCuePanel(); return; } fn(e); });
    };
    const trackEl = $('cueTrack');
    if (trackEl && trackEl.dataset.cueBound !== '1') {
      trackEl.dataset.cueBound = '1';
      trackEl.addEventListener('change', function () {
        S().key = trackEl.value;
        S().id = null;
        syncCuePanel();
        try { if (typeof drawWave === 'function') drawWave(); } catch (_) {}
      });
    }
    const selEl = $('cueSel');
    if (selEl && selEl.dataset.cueBound !== '1') {
      selEl.dataset.cueBound = '1';
      selEl.addEventListener('change', function () {
        S().id = selEl.value || null;
        syncCuePanel();
        try { if (typeof drawWave === 'function') drawWave(); } catch (_) {}
      });
    }
    ['cueName', 'cueStart', 'cueOffset', 'cueDur', 'cueGain', 'cueFi', 'cueFo', 'cuePan', 'cueSync', 'cueLoop', 'cueMute', 'cueColor'].forEach(function (id) {
      bind(id, 'change', function () {
        const c = readCueFieldsAndApply();
        if (c) { commitCueUI(); syncCuePanel(); }
      });
    });
    bind('cueAdd', 'click', addCueFromSource);
    bind('cueDup', 'click', duplicateSelectedCue);
    bind('cueDel', 'click', deleteSelectedCue);
    bind('cueStop', 'click', addStopMarker);
    bind('cueKeyAdd', 'click', cueKeyAdd);
    bind('cueKeyDel', 'click', cueKeyDel);
    const follow = $('audFollowTimeline');
    if (follow && follow.dataset.cueBound !== '1') {
      follow.dataset.cueBound = '1';
      follow.addEventListener('change', function () {
        const s = currentScene(); if (!s) return;
        if (window.__procBlock && window.__procBlock()) { follow.checked = !!s.audFollow; return; }
        s.audFollow = !!follow.checked;
        try { if (typeof save === 'function') save(); } catch (_) {}
        if (typeof flash === 'function') flash(s.audFollow ? 'Audition follows timeline: on' : 'Audition follows timeline: off');
      });
    }
    [['audExD', 'd'], ['audExM', 'm'], ['audExF', 'f']].forEach(function (pair) {
      const el = $(pair[0]); if (!el || el.dataset.cueBound === '1') return;
      el.dataset.cueBound = '1';
      el.addEventListener('change', function () {
        const s = currentScene(); if (!s) return;
        if (window.__procBlock && window.__procBlock()) { syncAuditionSceneUI(); return; }
        const ex = (s.audExclude && typeof s.audExclude === 'object') ? s.audExclude : {};
        ex[pair[1]] = !!el.checked;
        s.audExclude = { d: !!ex.d, m: !!ex.m, f: !!ex.f };
        try { if (typeof save === 'function') save(); } catch (_) {}
        if (typeof flash === 'function') flash((pair[1] === 'f' ? 'FX' : pair[1].toUpperCase()) + ' track ' + (el.checked ? 'excluded from' : 'included in') + ' audition');
      });
    });
    syncCuePanel();
    syncAuditionSceneUI();
  }
  if (typeof document !== 'undefined') {
    bindCueUI();
    window.__syncCuePanel = function () { try { syncCuePanel(); } catch (_) {} };
  }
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
    if (scene.audioCues && typeof scene.audioCues === 'object') {
      for (const k of ['d', 'm', 'f']) {
        const list = scene.audioCues[k];
        if (Array.isArray(list) && list.some(function (c) { return c && (c.src || c.srcKey || c.d) && c.sync !== 'stop'; })) return true;
      }
    }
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

  function audioBufferToCompactWav(buffer, opts) {
    const u8 = AM.encodeCompactWav ? AM.encodeCompactWav(buffer, opts) : new Uint8Array(0);
    return new Blob([u8], { type: 'audio/wav' });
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
    const scheduleSlice = function (buf, sl, pan, baseT, panPtsAbs, fromScene) {
      const src = off.createBufferSource(); src.buffer = buf;
      const gn = off.createGain();
      scheduleGain(gn, sl.points, baseT);
      src.connect(gn);
      const basePan = Math.max(-1, Math.min(1, +pan || 0));
      if (off.createStereoPanner && Array.isArray(panPtsAbs) && panPtsAbs.length > 1) {
        const pn = off.createStereoPanner();
        const fs = +fromScene || 0;
        for (let pi = 0; pi < panPtsAbs.length; pi++) {
          const tt = Math.max(0, Math.min(total, baseT + Math.max(0, panPtsAbs[pi][0] - fs)));
          const pv = Math.max(-1, Math.min(1, +panPtsAbs[pi][1] || 0));
          if (pi === 0) pn.pan.setValueAtTime(pv, tt);
          else pn.pan.linearRampToValueAtTime(pv, tt);
        }
        gn.connect(pn); pn.connect(off.destination);
      } else {
        addPan(gn, basePan);
      }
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
        if (!AM.audible(amix, t.key, t.muted)) continue;
        const cueDefs = (s.audioCues && Array.isArray(s.audioCues[t.key])) ? AM.normCueList(s.audioCues[t.key], t.key) : null;
        if (cueDefs) {
          // Multi-clip cue track: decode each cue source once, plan with stop-target resolution.
          const bufs = {}, bufByCue = {}, srcCache = {};
          for (const c of cueDefs) {
            if (c.sync === 'stop') continue;
            const src = c.src || (c.srcKey && s[c.srcKey]) || '';
            if (!src) continue;
            if (!(src in srcCache)) srcCache[src] = await decodeDataUri(off, src);
            const b = srcCache[src];
            if (b) { bufs[src] = b; bufByCue[c.id] = b; }
          }
          const syncKey = t.key === 'd' ? 'dSync' : t.key === 'm' ? 'mSync' : 'fSync';
          const plans = AM.planCues({
            key: t.key, cues: cueDefs, amix: amix, muted: t.muted, vol: t.vol, delay: t.d,
            sceneDur: sceneDur, afIn: afIn, afOut: afOut, mode: AM.normSync(s[syncKey]),
            sourceDurFor: function (c) { const b = bufByCue[c.id]; return b ? b.duration : 0; }
          });
          for (const item of plans) {
            const buf = bufByCue[item.id];
            if (!buf) continue;
            const sl = AM.slice(item.plan, r.from, r.from + r.dur, item.mode);
            if (sl.silent) continue;
            const pp = AM.panPoints(item.plan, r.from, r.from + r.dur);
            scheduleSlice(buf, sl, t.pan, T0, pp.length > 1 ? pp : null, r.from);
          }
          continue;
        }
        if (!t.u) continue;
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
  AM.audioBufferToCompactWav = audioBufferToCompactWav;
  AM.renderOfflineMix = renderOfflineMix;
  window.__renderAudioMix = renderOfflineMix;
})();
