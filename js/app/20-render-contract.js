/* Deterministic render/export contract (Queue item 2).
   One frame-at-tFloat sampling contract shared by preview, thumbnails, PNG,
   spritesheet, HTML playback, SVG, and video export, plus a pure headless API
   for future runtime use. No DOM access in the sampling helpers. */
(function (root) {
  'use strict';
  var VERSION = 1;
  var CONTRACT = 'ava-render/1';

  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }
  function isArr(v) { return Array.isArray(v); }

  function frameCount(frames) { return (isArr(frames) && frames.length) ? frames.length : 0; }

  function rangeDuration(frames, fps, start, end) {
    var f = Math.max(1, num(fps, 12));
    var n = frameCount(frames);
    var a = Math.max(0, Math.floor(num(start, 0)));
    var b = n ? Math.min(n - 1, end == null ? n - 1 : Math.floor(num(end, n - 1))) : -1;
    var t = 0;
    for (var i = a; i <= b; i++) t += Math.max(1, num(frames[i] && frames[i].h, 1)) / f;
    return t;
  }

  /* Resolve a time (seconds) to a deterministic frame index + float frame position.
     Uses AvaTimeline.frameAtTime when available and mirrors its hold semantics. */
  function sampleAtTime(frames, timeSec, fps, start, end) {
    var T = root.AvaTimeline;
    var f = Math.max(1, num(fps, 12));
    var n = frameCount(frames);
    var a = Math.max(0, Math.floor(num(start, 0)));
    var b = n ? Math.min(n - 1, end == null ? n - 1 : Math.floor(num(end, n - 1))) : -1;
    var t0 = Math.max(0, num(timeSec, 0));
    var s = null;
    if (T && typeof T.frameAtTime === 'function') {
      try { s = T.frameAtTime(frames, t0, f, a, b); } catch (_) { s = null; }
    }
    if (!s) {
      if (!n || a > b) {
        s = { index: Math.max(0, a), tFloat: Math.max(0, a), time: 0, local: 0, dur: 0, duration: 0, atEnd: true };
      } else {
        var acc = 0;
        for (var i = a; i <= b; i++) {
          var dur = Math.max(1, num(frames[i] && frames[i].h, 1)) / f;
          var next = acc + dur;
          if (t0 < next || i === b) {
            var local = Math.max(0, Math.min(dur, t0 - acc));
            var frac = dur > 0 ? local / dur : 0;
            s = {
              index: i,
              tFloat: i + Math.min(0.999999, Math.max(0, frac)),
              time: Math.min(t0, next),
              local: local,
              dur: dur,
              duration: rangeDuration(frames, f, a, b),
              atEnd: t0 >= next - 1e-9 && i === b
            };
            break;
          }
          acc = next;
        }
        if (!s) {
          s = {
            index: b, tFloat: b + 0.999999, time: rangeDuration(frames, f, a, b),
            local: Math.max(1, num(frames[b] && frames[b].h, 1)) / f,
            dur: Math.max(1, num(frames[b] && frames[b].h, 1)) / f,
            duration: rangeDuration(frames, f, a, b), atEnd: true
          };
        }
      }
    }
    return {
      contract: CONTRACT,
      version: VERSION,
      source: 'time',
      index: Math.max(0, s.index | 0),
      tFloat: num(s.tFloat, 0),
      time: num(s.time, 0),
      local: num(s.local, 0),
      dur: num(s.dur, 0),
      duration: num(s.duration, rangeDuration(frames, f, a, b)),
      atEnd: !!s.atEnd
    };
  }

  /* Resolve any supported caller input to one canonical sample object:
     { tFloat } | { time | timeSec, fps, start, end } | { frame }. */
  function resolveSample(frames, opts) {
    opts = opts || {};
    var n = frameCount(frames);
    if (n && opts.time != null || (n && opts.timeSec != null)) {
      var ts = sampleAtTime(frames, opts.time != null ? opts.time : opts.timeSec, opts.fps, opts.start, opts.end);
      return ts;
    }
    if (!n && typeof opts === 'number') return { contract: CONTRACT, version: VERSION, source: 'tFloat', tFloat: 0, index: 0, count: 0 };
    var maxT = Math.max(0, n - 1);
    var tFloat, source;
    if (typeof opts === 'number' || typeof opts === 'string') {
      tFloat = num(opts, 0); source = 'tFloat';
    } else if (opts.tFloat != null) {
      tFloat = num(opts.tFloat, 0); source = 'tFloat';
    } else if (opts.frame != null) {
      tFloat = num(opts.frame, 0); source = 'frame';
    } else {
      tFloat = 0; source = 'default';
    }
    if (!n) return { contract: CONTRACT, version: VERSION, source: source, tFloat: 0, index: 0, count: 0 };
    if (tFloat < 0) tFloat = 0;
    if (tFloat > maxT) tFloat = maxT;
    var index = Math.floor(tFloat);
    if (index < 0) index = 0;
    if (index > n - 1) index = n - 1;
    return { contract: CONTRACT, version: VERSION, source: source, tFloat: tFloat, index: index, count: n };
  }

  function sceneCameraKeys(scene) {
    if (!scene) return [];
    if (isArr(scene.cameraTimeline) && scene.cameraTimeline.length) return scene.cameraTimeline;
    if (isArr(scene.cam)) return scene.cam;
    return [];
  }

  function cameraEase(opts) {
    if (opts && opts.defaultEase !== undefined) return opts.defaultEase;
    if (typeof root.camEaseVal === 'function') {
      try { return root.camEaseVal(); } catch (_) { }
    }
    return 0;
  }

  function steppedMode(scene, opts) {
    if (opts && opts.stepped != null) return !!opts.stepped;
    if (typeof root.__interpStepped === 'function') {
      try { return !!root.__interpStepped(); } catch (_) { }
    }
    return !!(scene && scene.interp === 'stepped');
  }

  /* Single camera sampling path. Preserves interactive follow/shake/collision overrides
     via __upgradeCam, stepped interpolation, scene camera keys and linear/eased fallback. */
  function cameraAt(scene, tFloat, opts) {
    opts = opts || {};
    if (Object.prototype.hasOwnProperty.call(opts, 'cam')) return opts.cam;
    var t = num(tFloat, 0);
    var cams = isArr(opts.cameras) ? opts.cameras : sceneCameraKeys(scene);
    if (!opts.skipUpgrade && typeof root.__upgradeCam === 'function') {
      try {
        var u = root.__upgradeCam(t, cams);
        if (u) return u;
      } catch (_) { }
    }
    if (steppedMode(scene, opts)) {
      if (!cams || !cams.length) return null;
      var held = null;
      for (var i = 0; i < cams.length; i++) { if (+cams[i].f <= t) held = cams[i]; }
      if (!held) held = cams[0];
      if (!held) return null;
      var hs = { x: +held.x, y: +held.y, z: +held.z, a: +held.a || 0 };
      if (held.tint != null) hs.tint = held.tint;
      if (held.attachedLayer != null) hs.attachedLayer = held.attachedLayer;
      return hs;
    }
    var T = root.AvaTimeline;
    if (T && typeof T.sampleCameraKeys === 'function') {
      var sampled = T.sampleCameraKeys(cams, t, cameraEase(opts));
      if (sampled) return sampled;
      if (!cams || !cams.length) return null;
    }
    if (!cams || !cams.length) return null;
    var a = null, b = null;
    for (var j = 0; j < cams.length; j++) {
      var k = cams[j];
      if (!k) continue;
      if (+k.f <= t) a = k;
      if (+k.f >= t && !b) b = k;
    }
    if (!a) a = cams[0];
    if (!b || a === b) return { x: +a.x, y: +a.y, z: +a.z, a: +a.a || 0 };
    var tt = clamp01((t - (+a.f)) / (((+b.f) - (+a.f)) || 1));
    var m = (a.e != null ? a.e : cameraEase(opts));
    var ee = 0;
    if (T && typeof T.evalEase === 'function') ee = T.evalEase(tt, m);
    else if (typeof m === 'object') ee = 0;
    else if (m === 1) ee = tt * tt * (3 - 2 * tt);
    else if (m === 2) ee = 1 - (1 - tt) * (1 - tt);
    else if (m === 3) ee = tt < 1 ? 0 : 1;
    else ee = tt;
    return {
      x: (+a.x) + ((+b.x) - (+a.x)) * ee,
      y: (+a.y) + ((+b.y) - (+a.y)) * ee,
      z: (+a.z) + ((+b.z) - (+a.z)) * ee,
      a: (+a.a || 0) + (((+b.a || 0) - (+a.a || 0)) * ee)
    };
  }

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  /* Layer timeline sample + matrix at the same tFloat used by compose(). */
  function layerSample(sceneLike, layerIndex, tFloat) {
    var T = root.AvaTimeline;
    if (!sceneLike || !sceneLike.layerTimeline || !T || typeof T.sampleLayer !== 'function') return null;
    return T.sampleLayer(sceneLike.layerTimeline, layerIndex, num(tFloat, 0));
  }

  function layerMatrix(sceneLike, layerIndex, tFloat, fallback) {
    var s = layerSample(sceneLike, layerIndex, tFloat);
    var T = root.AvaTimeline;
    if (s && s.props && T && typeof T.hasTransformProps === 'function' && T.hasTransformProps(s.props)) {
      return T.propsToMatrix(s.props);
    }
    return fallback || null;
  }

  /* Compose a frame on a canvas context without camera/captions/flash/editor overlays.
     Shared by the editor view and thumbnails (which stay un-cammed by design). */
  function composeFrame(ctx, fr, tFloat, opts) {
    opts = opts || {};
    var tf = num(tFloat, 0);
    var cOpts = {};
    if (opts.compose && typeof opts.compose === 'object') {
      for (var k in opts.compose) if (Object.prototype.hasOwnProperty.call(opts.compose, k)) cOpts[k] = opts.compose[k];
    }
    if (cOpts.tFloat == null) cOpts.tFloat = tf;
    if (opts.export === true) cOpts.export = true;
    if (opts.cam !== undefined) cOpts.cam = opts.cam;
    var composeFn = root.compose || (typeof compose === 'function' ? compose : null);
    if (typeof composeFn === 'function') composeFn(fr, ctx, cOpts);
    if (typeof root.__upgradeDraw === 'function') root.__upgradeDraw(ctx, tf);
    return tf;
  }

  function noteRender(kind, info) {
    var out = { contract: CONTRACT, version: VERSION, mode: kind };
    if (info && typeof info === 'object') {
      for (var k in info) if (Object.prototype.hasOwnProperty.call(info, k)) out[k] = info[k];
    }
    root.__lastRenderContract = out;
    return out;
  }

  /* Single full-frame render path for playback, PNG, spritesheet, HTML playback and video.
     Callers pass a frame, tFloat, or time; output is the same composited frame. */
  function renderFrame(ctx, scene, frames, sample, opts) {
    opts = opts || {};
    var smp;
    if (sample && typeof sample === 'object' && sample.contract === CONTRACT && typeof sample.tFloat === 'number') {
      smp = resolveSample(frames, { tFloat: sample.tFloat });
    } else if (sample && typeof sample === 'object') {
      smp = resolveSample(frames, sample);
    } else {
      smp = resolveSample(frames, { tFloat: sample });
    }
    var fr = frames && frames[smp.index];
    if (!ctx || !fr) return null;
    var tFloat = smp.tFloat;
    var cam;
    if (opts.camera === false || opts.cam === false) cam = null;
    else if (opts.cam !== undefined) cam = opts.cam;
    else {
      var cams = opts.cameras !== undefined ? opts.cameras : sceneCameraKeys(scene);
      cam = cameraAt(scene, tFloat, { cameras: cams, defaultEase: opts.defaultEase, stepped: opts.stepped, skipUpgrade: opts.skipUpgradeCam });
    }
    var bgc;
    if (opts.alpha) bgc = 'transparent';
    else if (opts.bg !== undefined) bgc = opts.bg;
    else if (scene && scene.bg != null) bgc = scene.bg;
    else bgc = (typeof bg !== 'undefined') ? bg : '#ffffff';
    var caps;
    if (opts.caps === false) caps = null;
    else if (opts.caps !== undefined) caps = opts.caps;
    else if (scene && isArr(scene.caps)) caps = scene.caps;
    else caps = (typeof CAPS !== 'undefined') ? CAPS : [];
    var flashes;
    if (opts.flashes === false) flashes = null;
    else if (opts.flashes !== undefined) flashes = opts.flashes;
    else if (scene && isArr(scene.flashes)) flashes = scene.flashes;
    else flashes = (typeof FLASHES !== 'undefined') ? FLASHES : [];

    var prevFrame = root._renderFrame;
    root._renderFrame = smp.index;
    var drawCam = root.camDraw || (typeof camDraw === 'function' ? camDraw : null);
    if (typeof drawCam === 'function') {
      drawCam(ctx, fr, bgc, cam, caps, tFloat, flashes);
    } else {
      ctx.save();
      if (cam) {
        var cw = ctx.canvas ? ctx.canvas.width : 0, ch = ctx.canvas ? ctx.canvas.height : 0;
        ctx.translate(cw / 2, ch / 2);
        ctx.rotate(((cam.a || 0) * Math.PI) / 180);
        ctx.scale(cam.z, cam.z);
        ctx.translate(-cam.x, -cam.y);
      }
      if (bgc && bgc !== 'transparent') {
        var w = ctx.canvas ? ctx.canvas.width : 0, h = ctx.canvas ? ctx.canvas.height : 0;
        ctx.fillStyle = bgc; ctx.fillRect(0, 0, w, h);
      }
      composeFrame(ctx, fr, tFloat, { export: true, cam: cam || null });
      ctx.restore();
      if (caps && typeof root.capDraw === 'function') root.capDraw(ctx, caps, tFloat);
      if (flashes && typeof root.drawFlash === 'function') root.drawFlash(ctx, tFloat, flashes);
      if (typeof root.renderAvaFx === 'function') root.renderAvaFx(ctx);
    }
    root._renderFrame = prevFrame;
    return noteRender(opts.mode || 'frame', {
      tFloat: tFloat,
      frameIndex: smp.index,
      scene: scene && scene.n ? scene.n : null,
      camera: cam ? { x: +cam.x, y: +cam.y, z: +cam.z, a: +cam.a || 0 } : null,
      alpha: !!opts.alpha,
      source: smp.source
    });
  }

  var api = {
    VERSION: VERSION,
    CONTRACT: CONTRACT,
    rangeDuration: rangeDuration,
    sampleAtTime: sampleAtTime,
    frameAtTime: sampleAtTime,
    resolveSample: resolveSample,
    cameraAt: cameraAt,
    sceneCameraKeys: sceneCameraKeys,
    layerSample: layerSample,
    layerMatrix: layerMatrix,
    composeFrame: composeFrame,
    renderFrame: renderFrame,
    noteRender: noteRender
  };

  root.AvaRender = api;
  if (typeof window !== 'undefined') window.AvaRender = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
