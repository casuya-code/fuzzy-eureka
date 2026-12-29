/* Queue 48 pass 2: Pose Capture QA / polish helpers.
   Pure, dependency-free, Node + browser. Adds tuned landmark mapping
   (occlusion holds + foot fallback + confidence metrics), stage framing
   presets/anchors, deterministic video sample plans with guardrails,
   MediaPipe local/CDN source plans, real-device QA checklist data and
   progress/undo-label helpers. Loaded before 18-pose-capture.js. */
(function (root) {
  'use strict';

  var VERSION = 1;
  var MAX_SECONDS = 20;
  var MIN_SECONDS = 1;
  var MIN_FPS = 4;
  var MAX_FPS = 30;
  var MAX_SAMPLES = 300;
  var MAX_FRAME_STEP = 10;

  var JOINT_KEYS = ['head', 'neck', 'spineCtrl', 'hip', 'lSh', 'rSh', 'lEl', 'rEl', 'lHa', 'rHa', 'lKn', 'rKn', 'lFo', 'rFo'];
  var FRAME_PRESETS = {
    full: { label: 'Full body', keys: JOINT_KEYS, targetH: 0.62, centerY: 0.52 },
    upper: { label: 'Upper body', keys: ['head', 'neck', 'spineCtrl', 'hip', 'lSh', 'rSh', 'lEl', 'rEl', 'lHa', 'rHa'], targetH: 0.55, centerY: 0.5 },
    head: { label: 'Head & shoulders', keys: ['head', 'neck', 'lSh', 'rSh'], targetH: 0.24, centerY: 0.34 },
    recenter: { label: 'Recenter only', keys: JOINT_KEYS, targetH: null, centerY: 0.52 }
  };
  var FRAME_ANCHORS = ['center', 'bottom', 'top', 'left', 'right'];

  var MEDIAPIPE_LOCAL = {
    id: 'local',
    local: true,
    base: './js/vendor/mediapipe',
    bundle: './js/vendor/mediapipe/vision_bundle.mjs',
    wasmBase: './js/vendor/mediapipe/wasm',
    model: './js/vendor/mediapipe/pose_landmarker_lite.task',
    files: [
      './js/vendor/mediapipe/vision_bundle.mjs',
      './js/vendor/mediapipe/wasm/vision_wasm_internal.js',
      './js/vendor/mediapipe/wasm/vision_wasm_internal.wasm',
      './js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.js',
      './js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.wasm',
      './js/vendor/mediapipe/pose_landmarker_lite.task'
    ]
  };
  var MEDIAPIPE_CDN = {
    id: 'cdn',
    local: false,
    base: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',
    bundle: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
    wasmBase: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    model: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
  };

  var REAL_DEVICE_QA = [
    { id: 'android-camera', label: 'Android Chrome (https/localhost): Start camera prompts permission and shows live preview.' },
    { id: 'android-10s', label: 'Android Chrome: 10s full-body capture at 10 fps keeps UI responsive and memory stable.' },
    { id: 'occlusion', label: 'Walk behind a desk/occluder: low-confidence joints hold the last pose and a warning appears.' },
    { id: 'feet-side', label: 'Side view: ankles/feet map via ankle or heel/foot fallback and do not collapse.' },
    { id: 'mirror', label: 'Mirror on/off matches the preview orientation and the applied rig pose.' },
    { id: 'video-range', label: 'Uploaded video: range start/end + frame step produces the deterministic sample count.' },
    { id: 'preview-seek', label: 'Preview seek jumps to the exact requested time and refreshes the projected pose.' },
    { id: 'framing', label: 'Framing presets (full/upper/head) + anchors keep the skeleton inside the stage.' },
    { id: 'offline', label: 'Local-only asset mode loads vision_bundle/wasm/model from js/vendor/mediapipe over http.' },
    { id: 'cancel-undo', label: 'Stop/cancel during countdown or recording leaves the timeline clean; capture undo label restores it.' },
    { id: 'guardrails', label: 'Max seconds/FPS/step guardrails cap long ranges with a visible warning.' },
    { id: 'close-cleanup', label: 'Closing the modal stops the camera stream and revokes object URLs.' }
  ];

  function clamp(v, a, b) { v = +v; if (!Number.isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
  function clonePose(p) {
    if (!p) return p;
    try { return JSON.parse(JSON.stringify(p)); } catch (e) { return p; }
  }
  function vis(p) {
    if (!p) return 0;
    if (typeof p.visibility === 'number') return p.visibility;
    if (typeof p.presence === 'number') return p.presence;
    return 1;
  }
  function lm(lms, idx, mirror) {
    var p = lms && lms[idx];
    if (!p) return null;
    return { x: mirror ? (1 - p.x) : p.x, y: p.y, v: vis(p) };
  }
  function mid(a, b) {
    if (!a && !b) return null;
    if (!a) return { x: b.x, y: b.y, v: (b.v || 0) * 0.65 };
    if (!b) return { x: a.x, y: a.y, v: (a.v || 0) * 0.65 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v || 0, b.v || 0) };
  }
  function betterPoint(a, b) {
    if (!a) return b;
    if (!b) return a;
    return (b.v || 0) > (a.v || 0) ? b : a;
  }

  function poseCollapsed(pose, W, H) {
    if (!pose || !pose.j) return true;
    W = W || 960; H = H || 540;
    var j = pose.j;
    var neck = j.neck, hip = j.hip;
    if (!neck || !hip || !Number.isFinite(neck.x) || !Number.isFinite(neck.y) || !Number.isFinite(hip.x) || !Number.isFinite(hip.y)) return true;
    var torso = Math.hypot(neck.x - hip.x, neck.y - hip.y);
    if (torso < Math.min(W, H) * 0.035) return true;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, n = 0;
    for (var k in j) {
      var pt = j[k];
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      n++;
      if (pt.x < minX) minX = pt.x; if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x; if (pt.y > maxY) maxY = pt.y;
    }
    if (n < 4) return true;
    var bw = maxX - minX, bh = maxY - minY;
    if (bh < H * 0.05 && bw < W * 0.05) return true;
    return false;
  }

  /* Tuned 33-landmark -> 14-joint mapping. Returns {pose, metrics}.
     Occluded/low-confidence joints hold previous mapped joints when available,
     ankles fall back to heel/foot midpoints, and confidence warnings are reported. */
  function mapLandmarksToPose(landmarks, basePose, opts) {
    opts = opts || {};
    var conf = clamp(opts.conf != null ? opts.conf : 0.45, 0.1, 0.95);
    var smooth = clamp(opts.smooth != null ? opts.smooth : 0.55, 0, 0.95);
    var mirror = !!opts.mirror;
    var W = opts.W || 960, H = opts.H || 540;
    var prev = opts.prev || null;
    var out = clonePose(basePose);
    if (!landmarks || !out || !out.j) {
      return { pose: null, metrics: { confidence: 0, good: 0, total: JOINT_KEYS.length, missing: JOINT_KEYS.slice(), warnings: ['No landmarks or base pose.'], coreOk: false } };
    }
    var J = out.j;
    var get = function (i) { return lm(landmarks, i, mirror); };
    var nose = get(0), lEar = get(7), rEar = get(8);
    var lSh = get(11), rSh = get(12), lEl = get(13), rEl = get(14), lWr = get(15), rWr = get(16);
    var lHip = get(23), rHip = get(24), lKn = get(25), rKn = get(26);
    var lAn = get(27), rAn = get(28), lHeel = get(29), rHeel = get(30), lFoot = get(31), rFoot = get(32);
    var lAnk = betterPoint(lAn, mid(lHeel, lFoot));
    var rAnk = betterPoint(rAn, mid(rHeel, rFoot));

    var rawNeck = mid(lSh, rSh);
    var rawHip = mid(lHip, rHip);
    var warnings = [];
    var coreOk = !!(rawNeck && rawHip && rawNeck.v >= conf * 0.5 && rawHip.v >= conf * 0.5);
    if (!coreOk) {
      warnings.push('Torso not visible enough (neck/hips low confidence).');
      return { pose: null, metrics: { confidence: 0, good: 0, total: JOINT_KEYS.length, missing: JOINT_KEYS.slice(), warnings: warnings, coreOk: false } };
    }
    var srcTorso = Math.hypot(rawNeck.x - rawHip.x, rawNeck.y - rawHip.y);
    if (!Number.isFinite(srcTorso) || srcTorso < 0.012) {
      // Side/occluded fallback: approximate torso from shoulder span or hip span.
      var shSpan = (lSh && rSh) ? Math.abs(lSh.x - rSh.x) : 0;
      var hipSpan = (lHip && rHip) ? Math.abs(lHip.x - rHip.x) : 0;
      var span = Math.max(shSpan, hipSpan);
      if (span > 0.01) srcTorso = span * 1.35;
    }
    if (!Number.isFinite(srcTorso) || srcTorso < 0.012) {
      warnings.push('Torso is too small/collapsed to map.');
      return { pose: null, metrics: { confidence: 0, good: 0, total: JOINT_KEYS.length, missing: JOINT_KEYS.slice(), warnings: warnings, coreOk: false } };
    }

    var head = (nose && nose.v >= conf * 0.6) ? nose : (mid(lEar, rEar) || nose);
    var src = {
      head: head,
      neck: rawNeck,
      hip: rawHip,
      spineCtrl: { x: rawNeck.x * 0.45 + rawHip.x * 0.55, y: rawNeck.y * 0.45 + rawHip.y * 0.55, v: Math.min(rawNeck.v || 0, rawHip.v || 0) },
      lSh: lSh, rSh: rSh,
      lEl: lEl, rEl: rEl,
      lHa: lWr, rHa: rWr,
      lKn: lKn, rKn: rKn,
      lFo: lAnk, rFo: rAnk
    };

    var refHip = J.hip || { x: W / 2, y: H * 0.48 };
    var refNeck = J.neck || { x: W / 2, y: H * 0.31 };
    var refTorso = Math.max(1, Math.hypot(refNeck.x - refHip.x, refNeck.y - refHip.y));
    // Landmarks are normalized 0..1; map to stage pixels. Prefer separate x/y
    // scales driven by the torso and source aspect so a 16:9 body keeps its
    // proportions instead of collapsing to a few pixels.
    var minScale = opts.minScale != null ? opts.minScale : 20;
    var maxScale = opts.maxScale != null ? opts.maxScale : 4000;
    var aspect = (Number.isFinite(+opts.aspect) && +opts.aspect > 0) ? +opts.aspect : (W / H);
    var scaleX, scaleY;
    var refDY = refHip.y - refNeck.y, refDX = refHip.x - refNeck.x;
    var srcDY = rawHip.y - rawNeck.y, srcDX = rawHip.x - rawNeck.x;
    if (Math.abs(srcDY) >= 0.012 && refDY > 0) {
      scaleY = clamp(refDY / srcDY, minScale, maxScale);
      scaleX = clamp(scaleY * aspect, minScale, maxScale);
    } else if (Math.abs(srcDX) >= 0.012 && refDX > 0) {
      scaleX = clamp(refDX / srcDX, minScale, maxScale);
      scaleY = clamp(scaleX / aspect, minScale, maxScale);
    } else {
      var uniform = clamp(refTorso / srcTorso, minScale, maxScale);
      scaleX = uniform; scaleY = uniform;
    }
    var tx = refHip.x - rawHip.x * scaleX;
    var ty = refHip.y - rawHip.y * scaleY;

    if (!out.pins) out.pins = out.pins || null;
    var good = 0, missing = [], held = 0;
    for (var i = 0; i < JOINT_KEYS.length; i++) {
      var k = JOINT_KEYS[i];
      var spt = src[k];
      var hasDst = !!(out.j[k] && Number.isFinite(out.j[k].x) && Number.isFinite(out.j[k].y));
      var prevPt = (prev && prev.j && prev.j[k] && Number.isFinite(prev.j[k].x) && Number.isFinite(prev.j[k].y)) ? prev.j[k] : null;
      if (!hasDst && !prevPt) { missing.push(k); continue; }
      if (!spt || (spt.v || 0) < conf) {
        missing.push(k);
        if (prevPt) { if (!out.j[k]) out.j[k] = { x: prevPt.x, y: prevPt.y }; else { out.j[k].x = prevPt.x; out.j[k].y = prevPt.y; } held++; }
        continue;
      }
      if (!out.j[k]) out.j[k] = { x: prevPt ? prevPt.x : refHip.x, y: prevPt ? prevPt.y : refHip.y };
      var x = spt.x * scaleX + tx;
      var y = spt.y * scaleY + ty;
      x = Math.max(-W * 0.2, Math.min(W * 1.2, x));
      y = Math.max(-H * 0.2, Math.min(H * 1.2, y));
      if (prevPt) {
        x = prevPt.x + (x - prevPt.x) * (1 - smooth);
        y = prevPt.y + (y - prevPt.y) * (1 - smooth);
      }
      out.j[k] = { x: x, y: y };
      good++;
    }

    if (good < 4 && !prev) {
      warnings.push('Too few confident joints mapped (' + good + '/' + JOINT_KEYS.length + ').');
      return { pose: null, metrics: { confidence: good / JOINT_KEYS.length, good: good, total: JOINT_KEYS.length, missing: missing, warnings: warnings, coreOk: true } };
    }

    // Head fallback: place above neck by reference offset when head is occluded.
    if ((!src.head || (src.head.v || 0) < conf) && out.j.neck && out.j.head) {
      var bHead = (basePose && basePose.j) ? basePose.j.head : null;
      var bNeck = (basePose && basePose.j) ? basePose.j.neck : null;
      if (prev && prev.j && prev.j.head) {
        out.j.head = { x: prev.j.head.x, y: prev.j.head.y };
      } else if (bHead && bNeck) {
        out.j.head = { x: out.j.neck.x + (bHead.x - bNeck.x), y: out.j.neck.y + (bHead.y - bNeck.y) };
      }
    }
    // One-side shoulder/hip hold when weak.
    ['lSh', 'rSh', 'hip'].forEach(function (jk) {
      if (src[jk] && (src[jk].v || 0) < conf && prev && prev.j && prev.j[jk] && out.j[jk]) {
        out.j[jk] = { x: prev.j[jk].x, y: prev.j[jk].y };
      }
    });

    if (poseCollapsed(out, W, H)) {
      warnings.push('Mapped pose looks collapsed/degenerate; holding previous pose.');
      return { pose: null, metrics: { confidence: good / JOINT_KEYS.length, good: good, total: JOINT_KEYS.length, missing: missing, warnings: warnings, coreOk: true } };
    }

    var confidence = good / JOINT_KEYS.length;
    if (held > 0) warnings.push('Low confidence on ' + held + ' joint(s); holding previous pose for those.');
    if (missing.length) warnings.push('Missing/occluded: ' + missing.slice(0, 6).join(', ') + (missing.length > 6 ? '…' : ''));
    if (confidence < 0.65) warnings.push('Pose confidence ' + Math.round(confidence * 100) + '% (increase visibility or lower confidence threshold).');

    out._li = opts.li != null ? opts.li : out._li;
    return {
      pose: out,
      metrics: {
        confidence: confidence, good: good, total: JOINT_KEYS.length, missing: missing,
        warnings: warnings, coreOk: true, held: held, scale: scaleY, scaleX: scaleX, scaleY: scaleY, mirror: mirror
      }
    };
  }

  function transformPose(pose, opts) {
    opts = opts || {};
    var W = opts.W || 960, H = opts.H || 540;
    var presetName = FRAME_PRESETS[opts.preset] ? opts.preset : 'full';
    var preset = FRAME_PRESETS[presetName];
    var anchor = FRAME_ANCHORS.indexOf(opts.anchor) >= 0 ? opts.anchor : 'center';
    var scaleMul = clamp((opts.scale != null ? +opts.scale : 1), 0.4, 2.5);
    var offsetX = Number.isFinite(+opts.offsetX) ? +opts.offsetX : 0;
    var offsetY = Number.isFinite(+opts.offsetY) ? +opts.offsetY : 0;
    var p = clonePose(pose);
    if (!p || !p.j) return p;
    var j = p.j;
    var keys = [];
    var i, k;
    for (i = 0; i < preset.keys.length; i++) {
      k = preset.keys[i];
      if (j[k] && Number.isFinite(j[k].x) && Number.isFinite(j[k].y)) keys.push(k);
    }
    if (keys.length < 2) {
      keys = [];
      for (k in j) if (j[k] && Number.isFinite(j[k].x) && Number.isFinite(j[k].y)) keys.push(k);
    }
    if (!keys.length) return p;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (i = 0; i < keys.length; i++) {
      var pt = j[keys[i]];
      if (pt.x < minX) minX = pt.x; if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x; if (pt.y > maxY) maxY = pt.y;
    }
    var bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    var fit = preset.targetH ? clamp((preset.targetH * H) / bh, 0.2, 3.5) : 1;
    var s = fit * scaleMul;
    // Scale around bbox center and place by anchor.
    var newW = bw * s, newH = bh * s;
    var targetCx = W * 0.5;
    var targetCy = H * preset.centerY;
    if (anchor === 'bottom') targetCy = H * 0.92 - newH / 2;
    else if (anchor === 'top') targetCy = H * 0.08 + newH / 2;
    else if (anchor === 'left') targetCx = W * 0.08 + newW / 2;
    else if (anchor === 'right') targetCx = W * 0.92 - newW / 2;
    var tx = targetCx - cx * s;
    var ty = targetCy - cy * s;
    for (i = 0; i < keys.length; i++) {
      k = keys[i];
      var q = j[k];
      j[k] = {
        x: clamp(q.x * s + tx + offsetX, -W * 0.25, W * 1.25),
        y: clamp(q.y * s + ty + offsetY, -H * 0.25, H * 1.25)
      };
    }
    p._frame = { preset: presetName, anchor: anchor, scale: scaleMul, offsetX: offsetX, offsetY: offsetY, factor: s };
    return p;
  }

  function fitPoseToStage(pose, opts) { return transformPose(pose, opts); }

  function poseBounds(pose, W, H) {
    if (!pose || !pose.j) return null;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, n = 0;
    for (var k in pose.j) {
      var pt = pose.j[k];
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      n++;
      if (pt.x < minX) minX = pt.x; if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x; if (pt.y > maxY) maxY = pt.y;
    }
    if (!n) return null;
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, width: maxX - minX, height: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, count: n };
  }

  function buildSamplePlan(opts) {
    opts = opts || {};
    var source = opts.sourceKind || opts.source || 'camera';
    if (source === 'uploaded-video') source = 'video';
    var fpsReq = +opts.fps; if (!Number.isFinite(fpsReq)) fpsReq = 10;
    var fps = Math.round(clamp(fpsReq, MIN_FPS, MAX_FPS));
    var maxReq = +opts.maxSec; if (!Number.isFinite(maxReq)) maxReq = 10;
    var maxSec = clamp(maxReq, MIN_SECONDS, MAX_SECONDS);
    var stepReq = +opts.frameStep; if (!Number.isFinite(stepReq)) stepReq = 1;
    var step = Math.round(clamp(stepReq, 1, MAX_FRAME_STEP));
    var warnings = [];
    if (fpsReq > MAX_FPS) warnings.push('FPS limited to ' + MAX_FPS + '.');
    if (fpsReq < MIN_FPS) warnings.push('FPS raised to ' + MIN_FPS + '.');
    if (maxReq > MAX_SECONDS) warnings.push('Max duration limited to ' + MAX_SECONDS + 's.');
    if (maxReq < MIN_SECONDS) warnings.push('Max duration raised to ' + MIN_SECONDS + 's.');
    if (stepReq > MAX_FRAME_STEP) warnings.push('Frame step limited to ' + MAX_FRAME_STEP + '.');
    var effFps = fps / step;
    var startFrame = Number.isFinite(+opts.startFrame) ? Math.max(0, Math.round(+opts.startFrame)) : 0;
    var base = {
      source: source, fps: fps, effectiveFps: effFps, step: step, maxSec: maxSec,
      startFrame: startFrame, warnings: warnings,
      clamped: { fps: fps !== fpsReq, maxSec: maxSec !== maxReq, step: step !== stepReq }
    };
    if (source === 'image') {
      base.startTime = 0; base.endTime = 0; base.duration = 0;
      base.sampleCount = 1; base.times = []; base.frameCount = 1;
      return base;
    }
    if (source === 'video') {
      var duration = Number.isFinite(+opts.duration) && +opts.duration > 0 ? +opts.duration : maxSec;
      var rawStart = Number.isFinite(+opts.startTime) ? +opts.startTime : 0;
      var startTime = clamp(rawStart, 0, duration);
      if (rawStart < 0) warnings.push('Range start clamped to 0.');
      if (rawStart > duration) warnings.push('Range start after video end; clamped to end.');
      var rawEnd = (opts.endTime != null && opts.endTime !== '' && Number.isFinite(+opts.endTime)) ? +opts.endTime : null;
      var endTime = rawEnd != null ? clamp(rawEnd, startTime, duration) : Math.min(duration, startTime + maxSec);
      if (rawEnd != null && rawEnd > duration) warnings.push('Range end clamped to video duration.');
      if (rawEnd != null && rawEnd < startTime) { endTime = startTime; warnings.push('Range end before start; using start time.'); }
      if (endTime - startTime > maxSec) {
        endTime = startTime + maxSec;
        warnings.push('Sample range limited to ' + maxSec + 's.');
      }
      var span = endTime - startTime;
      var n = span <= 0 ? 1 : Math.ceil(span * effFps - 1e-9);
      if (n > MAX_SAMPLES) {
        n = MAX_SAMPLES;
        warnings.push('Sample count limited to guardrail ' + MAX_SAMPLES + '; reduce range/FPS or increase frame step.');
      }
      n = Math.max(1, n);
      var times = [];
      for (var i = 0; i < n; i++) times.push(Math.round((startTime + i / effFps) * 1000) / 1000);
      base.duration = duration; base.startTime = startTime; base.endTime = endTime;
      base.sampleCount = n; base.times = times; base.frameCount = n;
      return base;
    }
    // Camera / default realtime sampling.
    var total = Math.max(1, Math.round(maxSec * effFps));
    if (total > MAX_SAMPLES) {
      total = MAX_SAMPLES;
      warnings.push('Sample count limited to guardrail ' + MAX_SAMPLES + '; reduce seconds/FPS or increase frame step.');
    }
    base.duration = maxSec; base.startTime = 0; base.endTime = maxSec;
    base.sampleCount = total; base.times = []; base.frameCount = total;
    return base;
  }

  function assetSources(mode) {
    mode = (mode === 'local' || mode === 'cdn') ? mode : 'auto';
    if (mode === 'local') return [Object.assign({}, MEDIAPIPE_LOCAL)];
    if (mode === 'cdn') return [Object.assign({}, MEDIAPIPE_CDN)];
    return [Object.assign({}, MEDIAPIPE_CDN), Object.assign({}, MEDIAPIPE_LOCAL)];
  }

  function assetModeLabel(mode) {
    if (mode === 'local') return 'Local vendor only (offline)';
    if (mode === 'cdn') return 'CDN only';
    return 'Auto (CDN, then local fallback)';
  }

  function clampSeekTime(sec, duration) {
    var d = Number.isFinite(+duration) && +duration > 0 ? +duration : 0;
    var t = Number.isFinite(+sec) ? +sec : 0;
    if (d <= 0) return 0;
    return Math.max(0, Math.min(d, t));
  }

  function progressPercent(done, total) {
    var d = Math.max(0, +total || 0);
    var n = Math.max(0, +done || 0);
    if (!d) return 0;
    return Math.max(0, Math.min(100, (n / d) * 100));
  }

  function buildHistoryLabel(count, opts) {
    opts = opts || {};
    var n = Math.max(0, Math.round(+count || 0));
    var parts = [n + (n === 1 ? ' key' : ' keys')];
    if (opts.fps) parts.push(Math.round(+opts.fps) + ' fps');
    if (opts.source) parts.push(String(opts.source));
    if (opts.range) parts.push(String(opts.range));
    return 'AI pose capture (' + parts.join(', ') + ')';
  }

  function qaChecklist(env) {
    env = env || {};
    var out = [];
    function add(id, label, status, detail) { out.push({ id: id, label: label, status: status, detail: detail || '' }); }
    var aiRequested = !!env.aiRequested;
    if (!env.landmarkerLoaded) add('lazy', 'Lazy AI load (no model until Load AI)', 'pass', 'No landmarker loaded.');
    else if (aiRequested) add('lazy', 'Lazy AI load (no model until Load AI)', 'pass', 'Loaded on demand.');
    else add('lazy', 'Lazy AI load (no model until Load AI)', 'warn', 'A landmarker exists before an explicit Load AI action.');

    if (env.localAvailable === true) add('offline-assets', 'Local MediaPipe vendor assets', 'pass', 'Local files found under js/vendor/mediapipe.');
    else if (env.localAvailable === false) add('offline-assets', 'Local MediaPipe vendor assets', 'warn', 'Local vendor files missing; auto/CDN still works.');
    else add('offline-assets', 'Local MediaPipe vendor assets', 'skip', 'Not probed (use http/localhost to check local files).');

    if (env.isFileProtocol) add('protocol', 'Secure/module protocol', 'warn', 'file:// may block ES module/WASM; serve over http/localhost.');
    else add('protocol', 'Secure/module protocol', 'pass', 'Served over ' + (env.protocol || 'http(s)'));

    if (env.cameraSecure === false) add('camera-secure', 'Camera secure context', 'warn', 'Camera requires https or localhost.');
    else if (env.cameraSecure === true) add('camera-secure', 'Camera secure context', 'pass', 'Secure context available.');
    else add('camera-secure', 'Camera secure context', 'skip', 'Not probed in this environment.');

    if (env.sourceReady) add('source', 'Source loaded (' + (env.sourceKind || 'camera') + ')', 'pass', 'Ready for preview/record.');
    else if (env.sourceKind === 'camera') add('source', 'Camera source', 'skip', 'Click Start camera when ready (requires permission).');
    else add('source', 'Source loaded (' + (env.sourceKind || 'video/image') + ')', 'warn', 'Upload a video/image or start camera.');

    if (env.landmarkerLoaded) add('ai', 'AI model loaded', 'pass', 'On-device landmarker ready.');
    else add('ai', 'AI model loaded', 'warn', 'Click Load AI (lazy download).');

    if (env.hasPose) {
      var conf = Math.round((+env.confidence || 0) * 100);
      add('confidence', 'Pose confidence', (+env.confidence || 0) >= 0.65 ? 'pass' : 'warn', 'Latest pose confidence ' + conf + '%.' + ((env.warnings && env.warnings.length) ? ' ' + env.warnings[0] : ''));
    } else add('confidence', 'Pose confidence', 'skip', 'Preview a pose to measure confidence.');

    var planWarnings = env.planWarnings || [];
    if (planWarnings.length) add('plan', 'Sampling plan guardrails', 'warn', planWarnings.join(' '));
    else add('plan', 'Sampling plan guardrails', 'pass', env.planSummary || 'Within guardrails.');

    var pass = out.filter(function (x) { return x.status === 'pass'; }).length;
    var warn = out.filter(function (x) { return x.status === 'warn'; }).length;
    var skip = out.filter(function (x) { return x.status === 'skip'; }).length;
    return { items: out, passed: pass, warned: warn, skipped: skip, ok: warn === 0 };
  }

  var api = {
    VERSION: VERSION,
    MAX_SECONDS: MAX_SECONDS, MIN_SECONDS: MIN_SECONDS, MIN_FPS: MIN_FPS, MAX_FPS: MAX_FPS,
    MAX_SAMPLES: MAX_SAMPLES, MAX_FRAME_STEP: MAX_FRAME_STEP,
    JOINT_KEYS: JOINT_KEYS, FRAME_PRESETS: FRAME_PRESETS, FRAME_ANCHORS: FRAME_ANCHORS,
    MEDIAPIPE_LOCAL: MEDIAPIPE_LOCAL, MEDIAPIPE_CDN: MEDIAPIPE_CDN, REAL_DEVICE_QA: REAL_DEVICE_QA,
    clamp: clamp, poseCollapsed: poseCollapsed, mapLandmarksToPose: mapLandmarksToPose,
    transformPose: transformPose, fitPoseToStage: fitPoseToStage, poseBounds: poseBounds,
    buildSamplePlan: buildSamplePlan, assetSources: assetSources, assetModeLabel: assetModeLabel,
    clampSeekTime: clampSeekTime, progressPercent: progressPercent, buildHistoryLabel: buildHistoryLabel,
    qaChecklist: qaChecklist
  };
  root.AvaPoseCaptureQA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
