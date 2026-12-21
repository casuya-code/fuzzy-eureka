/* Timeline engine (Item 1 / Phase 1).
   Pure, DOM-free helpers that model property animation separately from baked frames.

   Scene model (stored on each scene object in SC[]):
     scene.layerTimeline = {
       [layerIndex]: {
         keyframes: [{ f, props:{x,y,rot,scaleX,scaleY,skewX,skewY,opacity}, ease }],
         spans?: [{ from, to, kind:'motion'|'classic'|'shape', ease }]
       }
     }
     scene.cameraTimeline = [{ f, x, y, z, a, e, tint?, attachedLayer? }]

   Sampling semantics:
     - If a track has a non-empty `spans` array, interpolation happens only inside those spans;
       values outside spans hold the previous keyframe (before the first keyframe -> null so the
       legacy baked frame transform is used).
     - If `spans` is an array with zero items, the track is keyframe-hold only (no interpolation).
     - If `spans` is missing/undefined, adjacent keyframes imply a linear/eased span.

   When a scene has no timelines yet, every sampler returns null/empty and the existing
   frame-based renderer keeps behaving exactly as before.
*/
(function (root) {
  'use strict';

  var TIMELINE_VERSION = 1;
  var DEFAULT_PROPS = { x: 0, y: 0, rot: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 };
  var PROP_KEYS = ['x', 'y', 'rot', 'scaleX', 'scaleY', 'skewX', 'skewY', 'opacity'];
  var TRANSFORM_KEYS = ['x', 'y', 'rot', 'scaleX', 'scaleY', 'skewX', 'skewY'];
  var SPAN_KINDS = ['motion', 'classic', 'shape'];

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  function cubicBezier(t, x1, y1, x2, y2) {
    // Solve Bx(u) = t for u with Newton-Raphson, then return By(u).
    x1 = clamp01(x1); x2 = clamp01(x2);
    function B(u, a, b) { return ((1 - 3 * b + 3 * a) * u + (3 * b - 6 * a)) * u * u + 3 * a * u; }
    function dB(u, a, b) { return (3 * (1 - 3 * b + 3 * a) * u + 2 * (3 * b - 6 * a)) * u + 3 * a; }
    var u = t;
    for (var i = 0; i < 8; i++) {
      var x = B(u, x1, x2) - t;
      if (Math.abs(x) < 1e-7) break;
      var d = dB(u, x1, x2);
      if (Math.abs(d) < 1e-7) break;
      u -= x / d;
      if (u < 0) u = 0; else if (u > 1) u = 1;
    }
    // Bisection fallback for numerically awkward curves.
    var lo = 0, hi = 1;
    if (Math.abs(B(u, x1, x2) - t) > 1e-4) {
      for (var j = 0; j < 24; j++) {
        u = (lo + hi) / 2;
        if (B(u, x1, x2) < t) lo = u; else hi = u;
      }
    }
    return B(u, y1, y2);
  }

  function evalEase(t, ease) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (ease == null) return t;
    if (typeof ease === 'number') {
      if (ease === 1) return t * t * (3 - 2 * t);           // ease in-out (smoothstep)
      if (ease === 2) return 1 - (1 - t) * (1 - t);        // ease out
      if (ease === 3) return t < 1 ? 0 : 1;                // step
      return t;                                            // linear
    }
    if (typeof ease === 'string') {
      var k = ease.toLowerCase();
      if (k === 'linear' || k === 'line') return t;
      if (k === 'easeinout' || k === 'inout' || k === 'smooth') return t * t * (3 - 2 * t);
      if (k === 'easeout' || k === 'out') return 1 - (1 - t) * (1 - t);
      if (k === 'easein' || k === 'in') return t * t;
      if (k === 'step' || k === 'hold') return 0;
      return t;
    }
    if (typeof ease === 'object') {
      if (Array.isArray(ease.points) && ease.points.length === 4) {
        return cubicBezier(t, +ease.points[0], +ease.points[1], +ease.points[2], +ease.points[3]);
      }
      var p1x = +ease.p1x, p1y = +ease.p1y, p2x = +ease.p2x, p2y = +ease.p2y;
      if ([p1x, p1y, p2x, p2y].every(Number.isFinite)) {
        return cubicBezier(t, p1x, p1y, p2x, p2y);
      }
      if (ease.type === 'cubic-bezier') {
        return cubicBezier(t, +ease.x1, +ease.y1, +ease.x2, +ease.y2);
      }
    }
    return t;
  }

  /* Transform props <-> canvas 2D matrix [a,b,c,d,e,f].
     Matrix = Translate(x,y) * Rotate(rot) * ShearX(skewX) * Scale(scaleX, scaleY)
     (skewY is reserved for a future vertical shear; currently stored but treated as 0.) */
  function propsToMatrix(p) {
    p = p || {};
    var x = +p.x || 0, y = +p.y || 0;
    var sx = p.scaleX == null ? 1 : (+p.scaleX || 0);
    var sy = p.scaleY == null ? 1 : (+p.scaleY || 0);
    var r = +p.rot || 0;
    var k = +p.skewX || 0;
    var cr = Math.cos(r), sr = Math.sin(r);
    return [cr * sx, sr * sx, (cr * k - sr) * sy, (sr * k + cr) * sy, x, y];
  }

  function propsFromMatrix(m) {
    m = m || [1, 0, 0, 1, 0, 0];
    var a = +m[0] || 0, b = +m[1] || 0, c = +m[2] || 0, d = +m[3] || 0;
    var e = +m[4] || 0, f = +m[5] || 0;
    var sx = Math.hypot(a, b);
    if (sx < 1e-9) {
      return { x: e, y: f, rot: 0, scaleX: 0, scaleY: Math.hypot(c, d), skewX: 0, skewY: 0 };
    }
    var rot = Math.atan2(b, a);
    var det = a * d - b * c;
    var sy = det / sx;
    var k = sy !== 0 ? (a * c + b * d) / (sx * sy) : 0;
    return { x: e, y: f, rot: rot, scaleX: sx, scaleY: sy, skewX: k, skewY: 0 };
  }

  function cleanProps(p) {
    var o = {};
    if (!p) return o;
    for (var i = 0; i < PROP_KEYS.length; i++) {
      var k = PROP_KEYS[i];
      if (p[k] != null && Number.isFinite(+p[k])) o[k] = +p[k];
    }
    return o;
  }

  function lerpProps(A, B, t) {
    var o = {};
    var keys = {};
    var k;
    if (A) for (k in A) keys[k] = 1;
    if (B) for (k in B) keys[k] = 1;
    for (k in keys) {
      var av = A && A[k] != null && Number.isFinite(+A[k]) ? +A[k] : undefined;
      var bv = B && B[k] != null && Number.isFinite(+B[k]) ? +B[k] : undefined;
      if (av !== undefined && bv !== undefined) o[k] = av + (bv - av) * t;
      else if (bv !== undefined) o[k] = bv;
      else if (av !== undefined) o[k] = av;
    }
    return o;
  }

  function lerpColor(a, b, t) {
    if (a == null) return b;
    if (b == null) return a;
    var pa = parseHex(a), pb = parseHex(b);
    if (!pa || !pb) return t < 1 ? a : b;
    var r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
    var g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
    var bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
    return '#' + [r, g, bl].map(function (v) { return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); }).join('');
  }

  function parseHex(c) {
    if (typeof c !== 'string') return null;
    var s = c.trim();
    if (s.charAt(0) !== '#') return null;
    s = s.slice(1);
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (s.length !== 6) return null;
    var n = parseInt(s, 16);
    if (!Number.isFinite(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function sortedKeys(track) {
    var raw = (track && (track.keyframes || track.keys)) || [];
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var k = raw[i];
      if (!k || !Number.isFinite(+k.f)) continue;
      out.push({
        f: +k.f,
        props: cleanProps(k.props || {}),
        ease: k.ease != null ? k.ease : undefined
      });
    }
    out.sort(function (a, b) { return a.f - b.f; });
    // Last write wins if two keys share the same frame.
    var dedup = [];
    for (var j = 0; j < out.length; j++) {
      if (dedup.length && dedup[dedup.length - 1].f === out[j].f) dedup[dedup.length - 1] = out[j];
      else dedup.push(out[j]);
    }
    return dedup;
  }

  function lastKeyAtOrBefore(keys, t) {
    var hit = null;
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].f <= t) hit = keys[i]; else break;
    }
    return hit;
  }

  function easeFromSpanOrKey(span, keys) {
    if (span && span.ease != null) return span.ease;
    if (span && span.type != null) return span.type;
    var key = null;
    if (span) {
      for (var i = 0; i < keys.length; i++) if (keys[i].f === +span.from) { key = keys[i]; break; }
    }
    return key && key.ease != null ? key.ease : 'linear';
  }

  function sampleLayerTrack(track, tFloat) {
    if (!track) return null;
    var keys = sortedKeys(track);
    if (!keys.length) return null;
    var t = +tFloat;
    if (!Number.isFinite(t)) t = 0;
    var spans = track.spans;

    if (Array.isArray(spans) && spans.length) {
      for (var i = 0; i < spans.length; i++) {
        var sp = spans[i];
        if (!sp) continue;
        var from = +sp.from, to = +sp.to;
        if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) continue;
        if (t >= from && t <= to) {
          var ka = lastKeyAtOrBefore(keys, from);
          var kb = lastKeyAtOrBefore(keys, to);
          if (!ka || !kb) break;
          var u = clamp01((t - from) / (to - from));
          var e = evalEase(u, easeFromSpanOrKey(sp, keys));
          return {
            props: lerpProps(ka.props, kb.props, e),
            span: i,
            from: from,
            to: to,
            raw: u,
            eased: e
          };
        }
      }
      var held = lastKeyAtOrBefore(keys, t);
      return held ? { props: Object.assign({}, held.props), held: true } : null;
    }

    if (Array.isArray(spans)) {
      // Explicitly empty spans -> keyframe hold only.
      var hold = lastKeyAtOrBefore(keys, t);
      return hold ? { props: Object.assign({}, hold.props), held: true } : null;
    }

    // Implicit interpolation between adjacent keyframes.
    var prev = lastKeyAtOrBefore(keys, t);
    if (!prev) return null;
    var next = null;
    for (var j = 0; j < keys.length; j++) if (keys[j].f > t) { next = keys[j]; break; }
    if (!next || next.f === prev.f) {
      return { props: Object.assign({}, prev.props), held: true };
    }
    var uu = clamp01((t - prev.f) / (next.f - prev.f));
    var ease = prev.ease != null ? prev.ease : (next.ease != null ? next.ease : 'linear');
    var ee = evalEase(uu, ease);
    return {
      props: lerpProps(prev.props, next.props, ee),
      from: prev.f,
      to: next.f,
      raw: uu,
      eased: ee
    };
  }

  function sampleLayer(timeline, layerId, tFloat) {
    if (!timeline) return null;
    var track = timeline[layerId];
    if (!track) track = timeline[String(layerId)];
    return track ? sampleLayerTrack(track, tFloat) : null;
  }

  function sampleCameraKeys(keys, tFloat, defaultEase) {
    if (!Array.isArray(keys) || !keys.length) return null;
    var t = +tFloat;
    if (!Number.isFinite(t)) t = 0;
    var a = null, b = null;
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!k) continue;
      if (+k.f <= t) a = k;
      if (+k.f >= t && !b) b = k;
    }
    if (!a) a = keys[0];
    if (!b || a === b) {
      var base = { x: +a.x, y: +a.y, z: +a.z, a: +a.a || 0 };
      if (a.tint != null) base.tint = a.tint;
      if (a.attachedLayer != null) base.attachedLayer = a.attachedLayer;
      return base;
    }
    var u = (t - (+a.f)) / (((+b.f) - (+a.f)) || 1);
    u = clamp01(u);
    var m = (a.e != null ? +a.e : (defaultEase != null ? +defaultEase : 0));
    var ee = evalEase(u, m);
    var out = {
      x: (+a.x) + ((+b.x) - (+a.x)) * ee,
      y: (+a.y) + ((+b.y) - (+a.y)) * ee,
      z: (+a.z) + ((+b.z) - (+a.z)) * ee,
      a: (+a.a || 0) + (((+b.a || 0)) - (+a.a || 0)) * ee
    };
    if (a.tint != null || b.tint != null) out.tint = lerpColor(a.tint, b.tint, ee);
    if (a.attachedLayer != null) out.attachedLayer = a.attachedLayer;
    return out;
  }

  function cameraKeysFor(scene) {
    if (!scene) return null;
    if (Array.isArray(scene.cameraTimeline) && scene.cameraTimeline.length) return scene.cameraTimeline;
    return Array.isArray(scene.cam) ? scene.cam : null;
  }

  function sampleCamera(scene, tFloat, defaultEase) {
    return sampleCameraKeys(cameraKeysFor(scene), tFloat, defaultEase);
  }

  function sampleScene(scene, tFloat, defaultEase) {
    var tl = (scene && scene.layerTimeline) || null;
    var layerProps = {};
    if (tl) {
      for (var k in tl) {
        if (!Object.prototype.hasOwnProperty.call(tl, k)) continue;
        var s = sampleLayer(tl, k, tFloat);
        if (s) layerProps[k] = s.props;
      }
    }
    return {
      tFloat: Number.isFinite(+tFloat) ? +tFloat : 0,
      layerProps: layerProps,
      camera: sampleCamera(scene, tFloat, defaultEase)
    };
  }

  /* Convert a linear exposure-frame position (counting holds) into a frame-array index + fraction.
     tFloat = i + frac is what samplers expect for interpolating between timeline keys. */
  function frameFloatAtExposure(frames, exposure) {
    if (!Array.isArray(frames) || !frames.length) return { i: 0, frac: 0, tFloat: 0 };
    var acc = 0;
    for (var i = 0; i < frames.length; i++) {
      var h = Math.max(1, Math.round(+frames[i].h || 1));
      if (exposure < acc + h || i === frames.length - 1) {
        var frac = clamp01((exposure - acc) / h);
        return { i: i, frac: frac, tFloat: i + frac };
      }
      acc += h;
    }
    return { i: frames.length - 1, frac: 1, tFloat: frames.length - 1 };
  }

  function ensureTrack(timeline, layerId) {
    if (!timeline[layerId] || typeof timeline[layerId] !== 'object') timeline[layerId] = { keyframes: [] };
    var tr = timeline[layerId];
    if (!Array.isArray(tr.keyframes)) tr.keyframes = [];
    return tr;
  }

  function getLayerTrack(scene, layerId) {
    if (!scene || !scene.layerTimeline) return null;
    var tr = scene.layerTimeline[layerId];
    if (!tr) tr = scene.layerTimeline[String(layerId)];
    return tr && typeof tr === 'object' ? tr : null;
  }

  function layerKeyAt(scene, layerId, f) {
    var tr = getLayerTrack(scene, layerId);
    if (!tr || !Array.isArray(tr.keyframes)) return null;
    for (var i = 0; i < tr.keyframes.length; i++) {
      if (tr.keyframes[i] && +tr.keyframes[i].f === +f) return tr.keyframes[i];
    }
    return null;
  }

  function setLayerKey(scene, layerId, f, props, ease) {
    if (!scene) return null;
    if (!scene.layerTimeline || typeof scene.layerTimeline !== 'object') scene.layerTimeline = {};
    var tr = ensureTrack(scene.layerTimeline, layerId);
    var prev = null;
    for (var pi = 0; pi < tr.keyframes.length; pi++) {
      if (+tr.keyframes[pi].f === +f) { prev = tr.keyframes[pi]; break; }
    }
    var key = { f: +f, props: cleanProps(props) };
    if (ease != null) key.ease = ease;
    else if (prev && prev.ease != null) key.ease = prev.ease;
    var replaced = false;
    for (var i = 0; i < tr.keyframes.length; i++) {
      if (+tr.keyframes[i].f === +f) { tr.keyframes[i] = key; replaced = true; break; }
    }
    if (!replaced) tr.keyframes.push(key);
    tr.keyframes.sort(function (a, b) { return (+a.f) - (+b.f); });
    return key;
  }

  function removeLayerKey(scene, layerId, f) {
    var tr = getLayerTrack(scene, layerId);
    if (!tr || !Array.isArray(tr.keyframes)) return false;
    var before = tr.keyframes.length;
    tr.keyframes = tr.keyframes.filter(function (k) { return +k.f !== +f; });
    return tr.keyframes.length !== before;
  }

  function setLayerSpan(scene, layerId, from, to, kind, ease) {
    if (!scene) return null;
    if (!scene.layerTimeline || typeof scene.layerTimeline !== 'object') scene.layerTimeline = {};
    var tr = ensureTrack(scene.layerTimeline, layerId);
    if (!Array.isArray(tr.spans)) tr.spans = [];
    var span = {
      from: +from,
      to: +to,
      kind: SPAN_KINDS.indexOf(kind) >= 0 ? kind : 'motion'
    };
    if (ease != null) span.ease = ease;
    tr.spans = tr.spans.filter(function (s) { return !(+s.from === +from && +s.to === +to); });
    tr.spans.push(span);
    tr.spans.sort(function (a, b) { return (+a.from) - (+b.from); });
    return span;
  }

  function removeLayerSpan(scene, layerId, from, to) {
    var tr = getLayerTrack(scene, layerId);
    if (!tr || !Array.isArray(tr.spans)) return false;
    var before = tr.spans.length;
    tr.spans = tr.spans.filter(function (s) {
      if (!s) return false;
      if (from == null || to == null) return true;
      return !(+s.from === +from && +s.to === +to);
    });
    if (tr.spans.length === before) return false;
    if (!tr.spans.length) delete tr.spans; // no spans left -> back to implicit auto spans
    return true;
  }

  function removeLayerSpansAt(scene, layerId, f) {
    var tr = getLayerTrack(scene, layerId);
    if (!tr || !Array.isArray(tr.spans) || !tr.spans.length) return false;
    var before = tr.spans.length;
    var at = +f;
    tr.spans = tr.spans.filter(function (s) {
      if (!s) return false;
      return !(+s.from <= at && at <= +s.to);
    });
    if (tr.spans.length === before) return false;
    if (!tr.spans.length) delete tr.spans;
    return true;
  }

  function setLayerSpansMode(scene, layerId, mode) {
    var tr = getLayerTrack(scene, layerId);
    if (!tr) return false;
    if (mode === 'hold') {
      if (Array.isArray(tr.spans) && tr.spans.length === 0) return false;
      tr.spans = [];
      return true;
    }
    // mode 'auto': remove explicit span list so adjacent keyframes interpolate.
    if (!Object.prototype.hasOwnProperty.call(tr, 'spans')) return false;
    delete tr.spans;
    return true;
  }

  function clearLayerTrack(scene, layerId) {
    if (!scene || !scene.layerTimeline) return false;
    var had = Object.prototype.hasOwnProperty.call(scene.layerTimeline, layerId) ||
      Object.prototype.hasOwnProperty.call(scene.layerTimeline, String(layerId));
    if (!had) return false;
    delete scene.layerTimeline[layerId];
    delete scene.layerTimeline[String(layerId)];
    return true;
  }

  function hasTransformProps(p) {
    if (!p) return false;
    for (var i = 0; i < TRANSFORM_KEYS.length; i++) {
      var k = TRANSFORM_KEYS[i];
      if (p[k] != null && Number.isFinite(+p[k])) return true;
    }
    return false;
  }

  function fullPropsFromMatrix(m) {
    var p = cleanProps(propsFromMatrix(m));
    if (p.x == null) p.x = 0;
    if (p.y == null) p.y = 0;
    if (p.rot == null) p.rot = 0;
    if (p.scaleX == null) p.scaleX = 1;
    if (p.scaleY == null) p.scaleY = 1;
    if (p.skewX == null) p.skewX = 0;
    if (p.skewY == null) p.skewY = 0;
    return p;
  }

  function setLayerTransformKey(scene, layerId, f, matrix, ease) {
    if (!scene) return null;
    var props = fullPropsFromMatrix(matrix);
    var existing = layerKeyAt(scene, layerId, f);
    if (existing && existing.props && existing.props.opacity != null) props.opacity = existing.props.opacity;
    return setLayerKey(scene, layerId, f, props, ease);
  }

  /* Ensure a frame has a full transform key. Existing keys that only carry opacity (or
     other non-transform props) are upgraded in place while keeping those props. */
  function ensureLayerTransformKey(scene, layerId, f, fallbackMatrix, ease) {
    if (!scene) return null;
    var existing = layerKeyAt(scene, layerId, f);
    if (existing && hasTransformProps(existing.props)) return existing;
    return setLayerTransformKey(scene, layerId, f, fallbackMatrix, ease);
  }

  /* Effective transform matrix for a layer at a float frame.
     When the scene has timeline keys with transform props, those win; otherwise the
     caller-provided fallback (usually the legacy frame canvas `_t`) is returned. */
  function layerMatrixAt(scene, layerId, tFloat, fallback) {
    var s = sampleLayer(scene && scene.layerTimeline, layerId, tFloat);
    if (s && hasTransformProps(s.props)) return propsToMatrix(s.props);
    return fallback || null;
  }

  function snapshotTimelines(scene) {
    scene = scene || {};
    function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; } }
    return {
      layerTimeline: clone(scene.layerTimeline || {}),
      cameraTimeline: clone(Array.isArray(scene.cameraTimeline) ? scene.cameraTimeline : (Array.isArray(scene.cam) ? scene.cam : []))
    };
  }

  function restoreTimelines(scene, snap) {
    if (!scene || !snap) return scene;
    scene.layerTimeline = JSON.parse(JSON.stringify(snap.layerTimeline || {}));
    var cam = JSON.parse(JSON.stringify(snap.cameraTimeline || []));
    scene.cameraTimeline = cam;
    scene.cam = cam;
    return scene;
  }

  /* -----------------------------------------------------------------------
     Frame structure remapping: keep layer timeline keys/spans and camera keys
     attached to the frames they belong to when frames are inserted/deleted/swapped.
  ----------------------------------------------------------------------- */
  function sceneCamera(scene) {
    if (!scene) return [];
    if (!Array.isArray(scene.cameraTimeline)) {
      scene.cameraTimeline = Array.isArray(scene.cam) ? scene.cam : [];
    }
    scene.cam = scene.cameraTimeline;
    return scene.cameraTimeline;
  }

  function eachLayerTrack(scene, fn) {
    if (!scene || !scene.layerTimeline || typeof scene.layerTimeline !== 'object') return;
    for (var k in scene.layerTimeline) {
      if (!Object.prototype.hasOwnProperty.call(scene.layerTimeline, k)) continue;
      var tr = scene.layerTimeline[k];
      if (tr && typeof tr === 'object') fn(tr, k);
    }
  }

  function sortKeysByF(list) {
    list.sort(function (a, b) { return (+a.f) - (+b.f); });
  }

  function rangeDuration(frames, fps, start, end) {
    var t = 0;
    var f = Math.max(1, +fps || 12);
    var a = Math.max(0, start | 0);
    var b = Math.min((frames ? frames.length - 1 : -1), end | 0);
    for (var i = a; i <= b; i++) t += Math.max(1, +((frames[i] && frames[i].h) || 1)) / f;
    return t;
  }

  function timeOfFrame(frames, frameIndex, fps, start) {
    var t = 0;
    var f = Math.max(1, +fps || 12);
    var a = Math.max(0, start | 0);
    var b = Math.max(a, Math.min(frameIndex | 0, (frames ? frames.length : 0)));
    for (var i = a; i < b && frames && i < frames.length; i++) t += Math.max(1, +((frames[i] && frames[i].h) || 1)) / f;
    return t;
  }

  function frameAtTime(frames, timeSec, fps, start, end) {
    var f = Math.max(1, +fps || 12);
    var a = Math.max(0, start | 0);
    var b = Math.min((frames ? frames.length - 1 : -1), end | 0);
    if (!frames || a > b) return { index: Math.max(0, a), tFloat: Math.max(0, a), time: 0, duration: 0, atEnd: true };
    var t = Math.max(0, +timeSec || 0);
    var acc = 0;
    for (var i = a; i <= b; i++) {
      var dur = Math.max(1, +((frames[i] && frames[i].h) || 1)) / f;
      var next = acc + dur;
      if (t < next || i === b) {
        var local = Math.max(0, Math.min(dur, t - acc));
        var frac = dur > 0 ? (local / dur) : 0;
        var tFloat = i + Math.min(0.999999, Math.max(0, frac));
        var atEnd = t >= next - 1e-9 && i === b;
        return { index: i, tFloat: tFloat, time: Math.min(t, next), local: local, dur: dur, duration: rangeDuration(frames, f, a, b), atEnd: atEnd };
      }
      acc = next;
    }
    var last = b;
    var total = rangeDuration(frames, f, a, b);
    return { index: last, tFloat: last + 0.999999, time: total, local: Math.max(1, +((frames[last] && frames[last].h) || 1)) / f, dur: Math.max(1, +((frames[last] && frames[last].h) || 1)) / f, duration: total, atEnd: true };
  }

  /* Insert `count` frames at frame index `at` (at >= 1 since insert-after-current never
     targets frame 0). Keys/spans/camera keys at or after `at` shift right. When
     duplicateFrom is an integer frame index, keys at that frame are copied into each
     inserted frame (Duplicate frame, Hit-freeze). */
  function insertFrames(scene, at, count, duplicateFrom) {
    at = Math.round(+at);
    count = Math.round(+count);
    if (!scene || !Number.isFinite(at) || at < 1 || !Number.isFinite(count) || count < 1) return false;
    var dup = duplicateFrom == null ? null : Math.round(+duplicateFrom);
    if (dup != null && (!Number.isFinite(dup) || dup < 0 || dup >= at)) dup = null;

    eachLayerTrack(scene, function (tr) {
      if (Array.isArray(tr.keyframes)) {
        for (var i = 0; i < tr.keyframes.length; i++) {
          var k = tr.keyframes[i];
          if (k && +k.f >= at) k.f = +k.f + count;
        }
        if (dup != null) {
          var src = null;
          for (var j = 0; j < tr.keyframes.length; j++) {
            if (tr.keyframes[j] && +tr.keyframes[j].f === dup) { src = tr.keyframes[j]; break; }
          }
          if (src) {
            for (var c = 1; c <= count; c++) {
              var cp = JSON.parse(JSON.stringify(src));
              cp.f = dup + c;
              tr.keyframes.push(cp);
            }
          }
        }
        sortKeysByF(tr.keyframes);
      }
      if (Array.isArray(tr.spans)) {
        for (var s = 0; s < tr.spans.length; s++) {
          var sp = tr.spans[s];
          if (!sp) continue;
          if (+sp.from >= at) sp.from = +sp.from + count;
          if (+sp.to >= at) sp.to = +sp.to + count;
        }
      }
    });

    var cam = sceneCamera(scene);
    for (var ci = 0; ci < cam.length; ci++) {
      if (cam[ci] && +cam[ci].f >= at) cam[ci].f = +cam[ci].f + count;
    }
    if (dup != null) {
      var csrc = null;
      for (var cj = 0; cj < cam.length; cj++) {
        if (cam[cj] && +cam[cj].f === dup) { csrc = cam[cj]; break; }
      }
      if (csrc) {
        for (var cc = 1; cc <= count; cc++) {
          var ccopy = JSON.parse(JSON.stringify(csrc));
          ccopy.f = dup + cc;
          cam.push(ccopy);
        }
      }
    }
    sortKeysByF(cam);
    return true;
  }

  /* Delete the frame at index `at`: keys on that frame are dropped, later keys shift left.
     Explicit spans keep their explicit-array mode even if no spans survive (hold-only). */
  function deleteFrame(scene, at) {
    at = Math.round(+at);
    if (!scene || !Number.isFinite(at) || at < 0) return false;

    eachLayerTrack(scene, function (tr) {
      if (Array.isArray(tr.keyframes)) {
        var out = [];
        for (var i = 0; i < tr.keyframes.length; i++) {
          var k = tr.keyframes[i];
          if (!k) continue;
          var f = +k.f;
          if (!Number.isFinite(f)) continue;
          if (f === at) continue;
          if (f > at) k.f = f - 1;
          out.push(k);
        }
        sortKeysByF(out);
        tr.keyframes = out;
      }
      if (Array.isArray(tr.spans)) {
        var keep = [];
        for (var s = 0; s < tr.spans.length; s++) {
          var sp = tr.spans[s];
          if (!sp) continue;
          var from = +sp.from, to = +sp.to;
          if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) continue;
          if (from === at || to === at) continue;
          if (at < from) {
            sp.from = from - 1;
            sp.to = to - 1;
            keep.push(sp);
          } else if (at > to) {
            keep.push(sp);
          } else if (to - 1 > from) {
            sp.to = to - 1;
            keep.push(sp);
          }
        }
        tr.spans = keep;
      }
    });

    var cam = sceneCamera(scene);
    var write = 0;
    for (var ci = 0; ci < cam.length; ci++) {
      var c = cam[ci];
      if (!c) continue;
      var cf = +c.f;
      if (!Number.isFinite(cf)) continue;
      if (cf === at) continue;
      if (cf > at) c.f = cf - 1;
      cam[write++] = c;
    }
    cam.length = write;
    scene.cam = cam;
    return true;
  }

  /* Swap the timeline data attached to two frames (frame reorder). */
  function swapFrames(scene, a, b) {
    a = Math.round(+a);
    b = Math.round(+b);
    if (!scene || !Number.isFinite(a) || !Number.isFinite(b) || a === b || a < 0 || b < 0) return false;
    function swapIn(list) {
      var fa = null, fb = null;
      for (var i = 0; i < list.length; i++) {
        var o = list[i];
        if (!o) continue;
        if (+o.f === a) fa = o;
        else if (+o.f === b) fb = o;
      }
      if (fa) fa.f = b;
      if (fb) fb.f = a;
      sortKeysByF(list);
    }
    eachLayerTrack(scene, function (tr) {
      if (Array.isArray(tr.keyframes)) swapIn(tr.keyframes);
    });
    swapIn(sceneCamera(scene));
    return true;
  }

  function normalizeScene(scene) {
    if (!scene) return scene;
    if (!scene.layerTimeline || typeof scene.layerTimeline !== 'object') scene.layerTimeline = {};
    if (!Array.isArray(scene.cameraTimeline)) {
      scene.cameraTimeline = Array.isArray(scene.cam) ? scene.cam : [];
    } else if (!Array.isArray(scene.cam)) {
      scene.cam = scene.cameraTimeline;
    }
    return scene;
  }

  var api = {
    TIMELINE_VERSION: TIMELINE_VERSION,
    DEFAULT_PROPS: DEFAULT_PROPS,
    PROP_KEYS: PROP_KEYS,
    TRANSFORM_KEYS: TRANSFORM_KEYS,
    SPAN_KINDS: SPAN_KINDS,
    rangeDuration: rangeDuration,
    timeOfFrame: timeOfFrame,
    frameAtTime: frameAtTime,
    evalEase: evalEase,
    cubicBezier: cubicBezier,
    propsToMatrix: propsToMatrix,
    propsFromMatrix: propsFromMatrix,
    cleanProps: cleanProps,
    lerpProps: lerpProps,
    hasTransformProps: hasTransformProps,
    fullPropsFromMatrix: fullPropsFromMatrix,
    layerMatrixAt: layerMatrixAt,
    snapshotTimelines: snapshotTimelines,
    restoreTimelines: restoreTimelines,
    sampleLayerTrack: sampleLayerTrack,
    sampleLayer: sampleLayer,
    sampleCameraKeys: sampleCameraKeys,
    sampleCamera: sampleCamera,
    sampleScene: sampleScene,
    frameFloatAtExposure: frameFloatAtExposure,
    getLayerTrack: getLayerTrack,
    layerKeyAt: layerKeyAt,
    setLayerKey: setLayerKey,
    setLayerTransformKey: setLayerTransformKey,
    ensureLayerTransformKey: ensureLayerTransformKey,
    removeLayerKey: removeLayerKey,
    setLayerSpan: setLayerSpan,
    removeLayerSpan: removeLayerSpan,
    removeLayerSpansAt: removeLayerSpansAt,
    setLayerSpansMode: setLayerSpansMode,
    clearLayerTrack: clearLayerTrack,
    insertFrames: insertFrames,
    deleteFrame: deleteFrame,
    swapFrames: swapFrames,
    normalizeScene: normalizeScene
  };

  if (typeof window !== 'undefined') window.AvaTimeline = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else if (root) root.AvaTimeline = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* ---------------------------------------------------------------------------
   Browser integration (Phase 2): auto-keyframe + command-based timeline undo.
   This block only runs in the browser (skipped when the module is required from Node).
--------------------------------------------------------------------------- */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!window.AvaTimeline) return;

  let autoKeyOn = false;

  function isNestedEdit() {
    try { return !!(window.__nestEditing && window.__nestEditing()); } catch (e) { return false; }
  }
  function timelineScene() {
    return (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
  }
  /* Timeline scene used for display/inspection operations. Nested timeline editing
     runs on temporary LM/frames with CAM/TK reset, so parent scene tracks must not
     be shown there. */
  function visibleTimelineScene() {
    return isNestedEdit() ? null : timelineScene();
  }

  function clone(v) {
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
  }

  function commitTimelineScene() {
    const s = timelineScene();
    if (!s) return;
    if (!s.layerTimeline || typeof s.layerTimeline !== 'object') s.layerTimeline = {};
    if (typeof CAM !== 'undefined') {
      s.cameraTimeline = CAM;
      s.cam = CAM;
    }
    if (typeof TK !== 'undefined') s.tk = TK;
  }

  /* Snapshot only timeline/camera data (small JSON objects), never full canvases. */
  function captureTimeline() {
    const s = timelineScene();
    const snap = window.AvaTimeline.snapshotTimelines(s);
    if (typeof TK !== 'undefined') snap.tk = clone(TK || {});
    return snap;
  }

  function restoreTimelineSnap(snap) {
    const s = timelineScene();
    if (!s || !snap) return;
    window.AvaTimeline.restoreTimelines(s, snap);
    if (typeof CAM !== 'undefined') CAM = s.cameraTimeline;
    if (Object.prototype.hasOwnProperty.call(snap, 'tk')) {
      const tk = clone(snap.tk || {});
      s.tk = tk;
      if (typeof TK !== 'undefined') TK = tk;
    }
  }

  function pushTimelineHistory(before, after, label) {
    if (!before || !after) return false;
    if (JSON.stringify(before) === JSON.stringify(after)) return false;
    const entry = {
      f: (typeof cur !== 'undefined' && cur) ? cur.f : 0,
      l: (typeof cur !== 'undefined' && cur) ? cur.l : 0,
      cmd: 'timeline',
      label: label || 'Timeline edit',
      before,
      after
    };
    hist.push(entry);
    if (hist.length > 30) hist.shift();
    redo = [];
    return true;
  }

  /* Run a one-shot timeline/camera/key edit as a single undoable command. */
  function timelineEdit(label, fn) {
    const before = captureTimeline();
    const res = fn ? fn() : undefined;
    commitTimelineScene();
    const after = captureTimeline();
    pushTimelineHistory(before, after, label);
    return res;
  }

  function currentLayerMatrix(layerId, fi) {
    const s = timelineScene();
    const f = frames[fi];
    const q = f && f.c && f.c[layerId];
    const base = (q && q._t) ? q._t.slice() : [1, 0, 0, 1, 0, 0];
    if (s && window.AvaTimeline) {
      const m = window.AvaTimeline.layerMatrixAt(s, layerId, fi, base);
      if (m) return m;
    }
    return base;
  }

  /* Write a full transform key at frame fi and mirror it into the frame canvas `_t` so
     legacy hit-testing / export helpers that still read `_t` stay consistent. */
  function setLayerMatrixKey(fi, layerId, matrix, ease) {
    const s = timelineScene();
    if (!s || !window.AvaTimeline) return null;
    if (!s.layerTimeline || typeof s.layerTimeline !== 'object') s.layerTimeline = {};
    const key = window.AvaTimeline.setLayerTransformKey(s, layerId, fi, matrix, ease);
    const q = frames[fi] && frames[fi].c && frames[fi].c[layerId];
    if (q) {
      if (typeof setM === 'function') setM(q, matrix);
      else q._t = matrix;
    }
    return key;
  }

  function layerHasTimeline(layerId) {
    const s = timelineScene();
    if (!s || !s.layerTimeline) return false;
    const tr = s.layerTimeline[layerId] || s.layerTimeline[String(layerId)];
    if (!tr || !Array.isArray(tr.keyframes) || !tr.keyframes.length) return false;
    for (let i = 0; i < tr.keyframes.length; i++) {
      if (window.AvaTimeline.hasTransformProps(tr.keyframes[i] && tr.keyframes[i].props)) return true;
    }
    return false;
  }

  /* -----------------------------------------------------------------------
     Phase 3 UI: frame picker, layer timeline inspector, keyframe/span markers.
  ----------------------------------------------------------------------- */
  let _tlUIReady = false;
  let _tlSeenFrame = -1, _tlSeenLayer = -1, _tlSeenFrames = -1;
  let _tlSpanAutoFrom = 1, _tlSpanAutoTo = 2;

  function el(id) { return document.getElementById(id); }
  function notify(msg) { if (typeof flash === 'function') flash(msg); }
  function timelineRig() {
    try {
      if (typeof isRig === 'function' && isRig(cur.l)) return true;
      return !!(LM && LM[cur.l] && LM[cur.l].type === 'rig');
    } catch (e) { return false; }
  }
  function canTimelineEdit() {
    if (typeof pre === 'function' && pre()) return false;
    return !!(typeof frames !== 'undefined' && frames && frames.length &&
      typeof LM !== 'undefined' && LM && LM[cur.l]);
  }
  function selectedEase() {
    const sel = el('tlEase');
    const v = sel ? sel.value : 'linear';
    return ['linear', 'easeinout', 'easeout', 'easein', 'hold'].indexOf(v) >= 0 ? v : 'linear';
  }
  function selectedSpanKind() {
    const sel = el('tlSpanKind');
    const v = sel ? sel.value : 'motion';
    return window.AvaTimeline.SPAN_KINDS.indexOf(v) >= 0 ? v : 'motion';
  }

  /* Same as timelineEdit() but reports whether a history command was pushed. */
  function runTimelineEdit(label, fn) {
    const before = captureTimeline();
    const res = fn ? fn() : undefined;
    commitTimelineScene();
    const after = captureTimeline();
    const changed = pushTimelineHistory(before, after, label);
    return { res: res, changed: changed };
  }

  function timelineGoFrame(v) {
    const total = frames.length;
    let n = Math.round(Number(v));
    if (!Number.isFinite(n)) n = cur.f + 1;
    n = Math.max(1, Math.min(total, n));
    const idx = n - 1;
    if (playing && typeof stop === 'function') stop();
    if (cur.f !== idx) { cur.f = idx; sync(); }
    else syncTransport();
    return idx;
  }

  function syncTransport() {
    if (typeof frames === 'undefined' || typeof cur === 'undefined') return;
    const fp = el('framePick'), ft = el('frameTotal');
    if (fp) {
      fp.max = String(frames.length);
      if (document.activeElement !== fp) fp.value = String(cur.f + 1);
    }
    if (ft) ft.textContent = '/ ' + frames.length;
  }

  function nextKeyFrameOneBasedAfter(layerId, f) {
    const s = timelineScene();
    const tr = window.AvaTimeline.getLayerTrack(s, layerId);
    if (!tr || !Array.isArray(tr.keyframes)) return 0;
    let best = Infinity;
    for (let i = 0; i < tr.keyframes.length; i++) {
      const k = tr.keyframes[i];
      if (!k) continue;
      const kf = +k.f;
      if (kf > f && kf < best) best = kf;
    }
    return Number.isFinite(best) ? best + 1 : 0;
  }

  function refreshSpanInputs(frameChanged) {
    const fromEl = el('tlSpanFrom'), toEl = el('tlSpanTo');
    if (!fromEl || !toEl) return;
    const n = frames.length;
    fromEl.max = String(n); toEl.max = String(n);
    const curFrom = Math.round(Number(fromEl.value));
    const curTo = Math.round(Number(toEl.value));
    const untouched = curFrom === _tlSpanAutoFrom && curTo === _tlSpanAutoTo;
    if (!frameChanged || !untouched) return;
    let from1 = cur.f + 1;
    let to1 = nextKeyFrameOneBasedAfter(cur.l, cur.f);
    if (!to1 || to1 <= from1) to1 = from1 + 1;
    if (from1 >= n) { from1 = Math.max(1, n - 1); to1 = n; }
    if (to1 > n) to1 = n;
    if (to1 <= from1 && from1 > 1) from1 = Math.max(1, to1 - 1);
    fromEl.value = String(from1);
    toEl.value = String(to1);
    _tlSpanAutoFrom = from1;
    _tlSpanAutoTo = to1;
  }

  function activeSpanAtFrame(track, frameIdx, keyFrames) {
    if (!track) return null;
    if (Array.isArray(track.spans)) {
      if (!track.spans.length) return null;
      for (let i = 0; i < track.spans.length; i++) {
        const sp = track.spans[i];
        if (!sp) continue;
        const from = +sp.from, to = +sp.to;
        if (Number.isFinite(from) && Number.isFinite(to) && from <= frameIdx && frameIdx < to) {
          return {
            kind: window.AvaTimeline.SPAN_KINDS.indexOf(sp.kind) >= 0 ? sp.kind : 'motion',
            from: from, to: to, ease: sp.ease, explicit: true
          };
        }
      }
      return null;
    }
    if (keyFrames.length < 2) return null;
    let prev = null, next = null;
    for (let i = 0; i < keyFrames.length; i++) {
      const kf = keyFrames[i];
      if (kf <= frameIdx) prev = kf;
      else if (next == null) { next = kf; break; }
    }
    if (prev != null && next != null && prev <= frameIdx && frameIdx < next) {
      return { kind: 'motion', from: prev, to: next, ease: undefined, explicit: false };
    }
    return null;
  }

  function explicitSpanCovering(track, frameIdx) {
    if (!track || !Array.isArray(track.spans) || !track.spans.length) return null;
    const at = +frameIdx;
    for (let i = 0; i < track.spans.length; i++) {
      const sp = track.spans[i];
      if (sp && +sp.from <= at && at <= +sp.to) return sp;
    }
    return null;
  }

  function decorateFrameCards() {
    const t = el('tl');
    if (!t || typeof frames === 'undefined' || typeof LM === 'undefined' || !cur) return;
    const s = visibleTimelineScene();
    if (s) window.AvaTimeline.normalizeScene(s);
    const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
    const rawKeys = (tr && Array.isArray(tr.keyframes)) ? tr.keyframes : [];
    const keyFrames = [];
    for (let i = 0; i < rawKeys.length; i++) {
      if (rawKeys[i] && Number.isFinite(+rawKeys[i].f)) keyFrames.push(+rawKeys[i].f);
    }
    keyFrames.sort(function (a, b) { return a - b; });
    const keySet = new Set(keyFrames);
    const camKeys = (typeof CAM !== 'undefined' && Array.isArray(CAM)) ? CAM : [];
    let tkKeys = [];
    try {
      if (typeof TK !== 'undefined' && TK) {
        const cand = TK[cur.l] || TK[cur.l + 1];
        if (Array.isArray(cand)) tkKeys = cand;
      }
    } catch (e) { tkKeys = []; }

    for (let i = 0; i < frames.length && i < t.children.length; i++) {
      const d = t.children[i];
      if (!d || !d._fm) continue;
      const fm = d._fm;
      const notes = [];
      let any = false;
      const spInfo = activeSpanAtFrame(tr, i, keyFrames);
      if (spInfo) {
        fm.sp.className = 'fspan on k-' + spInfo.kind;
        notes.push(spInfo.kind + ' span ' + (spInfo.from + 1) + '\u2192' + (spInfo.to + 1) + (spInfo.explicit ? '' : ' (auto)'));
        any = true;
      } else {
        fm.sp.className = 'fspan';
      }
      const hasKey = keySet.has(i);
      fm.ky.classList.toggle('on', hasKey);
      if (hasKey) { notes.push('layer key'); any = true; }
      const hasCam = camKeys.some(function (k) { return k && +k.f === i; });
      fm.cm.classList.toggle('on', hasCam);
      if (hasCam) { notes.push('camera key'); any = true; }
      let hasTk = false;
      for (let j = 0; j < tkKeys.length; j++) {
        if (tkKeys[j] && +tkKeys[j].f === i) { hasTk = true; break; }
      }
      fm.tk.classList.toggle('on', hasTk);
      if (hasTk) { notes.push('legacy layer key'); any = true; }
      fm.mk.classList.toggle('on', any);
      const f = frames[i];
      let title = 'Frame ' + (i + 1);
      if (f && +f.h > 1) title += ' \u00b7 hold \u00d7' + f.h;
      if (notes.length) title += ' \u00b7 ' + notes.join(' \u00b7 ');
      d.title = title;
    }
  }

  function updateTimelinePanel() {
    if (typeof frames === 'undefined' || typeof LM === 'undefined' || !cur) return;
    const s = visibleTimelineScene();
    if (s) window.AvaTimeline.normalizeScene(s);
    const rig = timelineRig();
    const layerTag = el('tlLayer');
    const layerName = (LM[cur.l] && LM[cur.l].n) ? LM[cur.l].n : ('Layer ' + (cur.l + 1));
    if (layerTag) layerTag.textContent = 'Layer: ' + layerName + (rig ? ' (rig)' : '');
    const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
    const keys = (tr && Array.isArray(tr.keyframes)) ? tr.keyframes : [];
    const keyList = keys.map(function (k) { return +k.f; }).filter(Number.isFinite).sort(function (a, b) { return a - b; });
    const sum = el('tlSum');
    if (sum) {
      if (!tr || (!keyList.length && !(Array.isArray(tr.spans) && tr.spans.length))) {
        sum.textContent = rig ? 'Rig layers use pose keyframes' : 'No track \u00b7 Set key to start';
      } else {
        let mode = 'auto spans';
        if (Array.isArray(tr.spans)) mode = tr.spans.length ? (tr.spans.length + ' span' + (tr.spans.length > 1 ? 's' : '')) : 'hold only';
        const at = keyList.indexOf(cur.f) >= 0 ? ' \u00b7 key here' : '';
        const ktxt = keyList.length ? (keyList.length + ' key' + (keyList.length > 1 ? 's' : '') + ' (' + keyList.map(function (f) { return f + 1; }).join(', ') + ')') : 'no keys';
        sum.textContent = ktxt + ' \u00b7 ' + mode + at;
      }
    }
    const hasOwnSpans = !!(tr && Object.prototype.hasOwnProperty.call(tr, 'spans'));
    const spanList = (tr && Array.isArray(tr.spans)) ? tr.spans : [];
    const hasKeys = keyList.length > 0;
    const hasTrack = !!(tr && (hasKeys || hasOwnSpans));
    const atKey = !!(tr && window.AvaTimeline.layerKeyAt(s, cur.l, cur.f));
    const atExplicitSpan = !!(tr && explicitSpanCovering(tr, cur.f));
    const dis = function (id, off) {
      const b = el(id);
      if (b) b.disabled = !!off;
    };
    dis('tlKeyAdd', rig);
    dis('tlKeyDel', rig || !atKey);
    dis('tlSpanAdd', rig || frames.length < 2);
    dis('tlSpanDel', rig || !atExplicitSpan);
    dis('tlSpanAuto', rig || !hasKeys || !hasOwnSpans);
    dis('tlSpanHold', rig || !hasKeys || (hasOwnSpans && spanList.length === 0));
    dis('tlTrackClear', rig || !hasTrack);
    const bAuto = el('tlSpanAuto'), bHold = el('tlSpanHold');
    if (bAuto) bAuto.classList.toggle('on', !rig && hasKeys && !hasOwnSpans);
    if (bHold) bHold.classList.toggle('on', !rig && hasKeys && hasOwnSpans && spanList.length === 0);
    const frameChanged = _tlSeenFrame !== cur.f || _tlSeenLayer !== cur.l || _tlSeenFrames !== frames.length;
    refreshSpanInputs(frameChanged);
    _tlSeenFrame = cur.f; _tlSeenLayer = cur.l; _tlSeenFrames = frames.length;
  }

  function refreshTimelineUI() {
    if (!_tlUIReady) return;
    if (typeof frames === 'undefined' || typeof LM === 'undefined' || typeof cur === 'undefined' || !cur) return;
    decorateFrameCards();
    updateTimelinePanel();
    syncTransport();
  }

  function setKeyHere() {
    if (!canTimelineEdit()) return;
    if (timelineRig()) { notify('Rig layers use pose keyframes (Keyframe pose), not transform timeline keys'); return; }
    const ease = selectedEase();
    const matrix = currentLayerMatrix(cur.l, cur.f);
    const r = runTimelineEdit('Set layer transform key', function () {
      setLayerMatrixKey(cur.f, cur.l, matrix, ease);
    });
    if (r.changed) {
      notify('Key set at frame ' + (cur.f + 1) + ' (' + ease + ')');
      sync();
    } else {
      notify('Key already up to date at frame ' + (cur.f + 1));
      refreshTimelineUI();
    }
  }

  function deleteKeyHere() {
    if (!canTimelineEdit()) return;
    if (timelineRig()) { notify('Rig layers use pose keyframes (Keyframe pose), not transform timeline keys'); return; }
    const s = timelineScene();
    if (!window.AvaTimeline.layerKeyAt(s, cur.l, cur.f)) {
      notify('No layer key at frame ' + (cur.f + 1));
      return;
    }
    const r = runTimelineEdit('Remove layer transform key', function () {
      const removed = window.AvaTimeline.removeLayerKey(s, cur.l, cur.f);
      if (removed) {
        const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
        if (tr && (!Array.isArray(tr.keyframes) || !tr.keyframes.length) &&
            !(Array.isArray(tr.spans) && tr.spans.length)) {
          window.AvaTimeline.clearLayerTrack(s, cur.l);
        }
      }
      return removed;
    });
    if (r.changed) { notify('Key removed at frame ' + (cur.f + 1)); sync(); }
  }

  function clearTrackHere() {
    if (!canTimelineEdit()) return;
    const s = timelineScene();
    if (!window.AvaTimeline.getLayerTrack(s, cur.l)) {
      notify('No timeline track on active layer');
      return;
    }
    const r = runTimelineEdit('Clear layer timeline', function () {
      return window.AvaTimeline.clearLayerTrack(s, cur.l);
    });
    if (r.changed) { notify('Layer timeline cleared'); sync(); }
  }

  function addSpanFromInputs() {
    if (!canTimelineEdit()) return;
    if (timelineRig()) { notify('Rig layers use pose keyframes (Keyframe pose), not transform timeline spans'); return; }
    const n = frames.length;
    if (n < 2) { notify('Add another frame before creating a span'); return; }
    const fromEl = el('tlSpanFrom'), toEl = el('tlSpanTo');
    let from = Math.round(Number(fromEl && fromEl.value));
    let to = Math.round(Number(toEl && toEl.value));
    if (!Number.isFinite(from) || !Number.isFinite(to)) { notify('Enter From and To frame numbers'); return; }
    if (from < 1 || to < 1 || from > n || to > n) { notify('Span frames must be between 1 and ' + n); return; }
    if (from >= to) { notify('Span From must be earlier than To'); return; }
    const fi0 = from - 1, fi1 = to - 1;
    const kind = selectedSpanKind();
    const ease = selectedEase();
    const s = timelineScene();
    const m0 = currentLayerMatrix(cur.l, fi0);
    const m1 = currentLayerMatrix(cur.l, fi1);
    const had0 = !!window.AvaTimeline.layerKeyAt(s, cur.l, fi0);
    const had1 = !!window.AvaTimeline.layerKeyAt(s, cur.l, fi1);
    const r = runTimelineEdit('Add layer span', function () {
      window.AvaTimeline.ensureLayerTransformKey(s, cur.l, fi0, m0, ease);
      window.AvaTimeline.ensureLayerTransformKey(s, cur.l, fi1, m1, ease);
      const q0 = frames[fi0] && frames[fi0].c && frames[fi0].c[cur.l];
      const q1 = frames[fi1] && frames[fi1].c && frames[fi1].c[cur.l];
      if (q0) { if (typeof setM === 'function') setM(q0, m0); else q0._t = m0; }
      if (q1) { if (typeof setM === 'function') setM(q1, m1); else q1._t = m1; }
      return window.AvaTimeline.setLayerSpan(s, cur.l, fi0, fi1, kind, ease);
    });
    if (r.changed) {
      const created = (had0 ? 0 : 1) + (had1 ? 0 : 1);
      notify('Span added: frames ' + from + '\u2013' + to + ' (' + kind + ', ' + ease + ')' +
        (created ? ' \u00b7 ' + created + ' endpoint key' + (created > 1 ? 's' : '') + ' created' : ''));
      sync();
    } else {
      notify('Span already up to date');
      refreshTimelineUI();
    }
  }

  function removeSpanHere() {
    if (!canTimelineEdit()) return;
    const s = timelineScene();
    const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
    if (!tr || !Array.isArray(tr.spans) || !tr.spans.length) {
      notify('No explicit span covers frame ' + (cur.f + 1) + ' (Auto spans use adjacent keys)');
      return;
    }
    const r = runTimelineEdit('Remove layer span', function () {
      return window.AvaTimeline.removeLayerSpansAt(s, cur.l, cur.f);
    });
    if (r.changed) { notify('Span removed at frame ' + (cur.f + 1)); sync(); }
    else notify('No explicit span covers frame ' + (cur.f + 1));
  }

  function setSpansModeClick(mode) {
    if (!canTimelineEdit()) return;
    const s = timelineScene();
    const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
    if (!tr || !Array.isArray(tr.keyframes) || !tr.keyframes.length) {
      notify('Add a layer key first');
      return;
    }
    const r = runTimelineEdit(mode === 'hold' ? 'Hold layer keys' : 'Auto layer spans', function () {
      return window.AvaTimeline.setLayerSpansMode(s, cur.l, mode);
    });
    if (r.changed) {
      notify(mode === 'hold' ? 'Layer keys now hold (no interpolation)' : 'Layer spans set to auto (adjacent keys interpolate)');
      sync();
    } else {
      notify(mode === 'hold' ? 'Layer already uses hold-only keys' : 'Layer already uses auto spans');
    }
  }

  function remapTimelineLayerIndex(at, delta) {
    if (isNestedEdit()) return;
    const s = timelineScene();
    if (!s || !s.layerTimeline || typeof s.layerTimeline !== 'object') return;
    const old = s.layerTimeline, next = {};
    const atN = +at, d = +delta;
    if (!Number.isFinite(atN) || !Number.isFinite(d)) return;
    for (const k in old) {
      if (!Object.prototype.hasOwnProperty.call(old, k)) continue;
      const ki = +k;
      if (!Number.isFinite(ki)) { next[k] = old[k]; continue; }
      if (d < 0 && ki === atN) continue;
      next[ki >= atN ? ki + d : ki] = old[k];
    }
    s.layerTimeline = next;
  }

  function swapTimelineLayerIndices(a, b) {
    if (isNestedEdit()) return;
    const s = timelineScene();
    if (!s || !s.layerTimeline || typeof s.layerTimeline !== 'object') return;
    const ka = +a, kb = +b;
    if (!Number.isFinite(ka) || !Number.isFinite(kb) || ka === kb) return;
    const va = s.layerTimeline[ka] !== undefined ? s.layerTimeline[ka] : s.layerTimeline[String(ka)];
    const vb = s.layerTimeline[kb] !== undefined ? s.layerTimeline[kb] : s.layerTimeline[String(kb)];
    delete s.layerTimeline[ka]; delete s.layerTimeline[String(ka)];
    delete s.layerTimeline[kb]; delete s.layerTimeline[String(kb)];
    if (va !== undefined) s.layerTimeline[kb] = va;
    if (vb !== undefined) s.layerTimeline[ka] = vb;
  }

  /* Frame insert/delete/swap wrappers keeping legacy TK tracks and active CAM in sync. */
  function remapTkInsert(at, count, dup) {
    const src = (typeof TK !== 'undefined' && TK) ? TK : {};
    const nt = {};
    for (const k in src) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      const arr = Array.isArray(src[k]) ? src[k] : [];
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it) continue;
        const cp = clone(it);
        cp.f = +cp.f >= at ? +cp.f + count : +cp.f;
        out.push(cp);
      }
      if (dup != null) {
        for (let c = 1; c <= count; c++) {
          for (let i = 0; i < arr.length; i++) {
            const it = arr[i];
            if (it && +it.f === dup) { const cp = clone(it); cp.f = dup + c; out.push(cp); }
          }
        }
      }
      out.sort(function (x, y) { return (+x.f) - (+y.f); });
      nt[k] = out;
    }
    return nt;
  }

  function remapTkDelete(at) {
    const src = (typeof TK !== 'undefined' && TK) ? TK : {};
    const nt = {};
    for (const k in src) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      const arr = Array.isArray(src[k]) ? src[k] : [];
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it) continue;
        const f = +it.f;
        if (f === at) continue;
        const cp = clone(it);
        if (f > at) cp.f = f - 1;
        out.push(cp);
      }
      out.sort(function (x, y) { return (+x.f) - (+y.f); });
      nt[k] = out;
    }
    return nt;
  }

  function remapTkSwap(a, b) {
    const src = (typeof TK !== 'undefined' && TK) ? TK : {};
    const nt = {};
    for (const k in src) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      const arr = Array.isArray(src[k]) ? src[k] : [];
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it) continue;
        const cp = clone(it);
        if (+cp.f === a) cp.f = b;
        else if (+cp.f === b) cp.f = a;
        out.push(cp);
      }
      out.sort(function (x, y) { return (+x.f) - (+y.f); });
      nt[k] = out;
    }
    return nt;
  }

  function commitAfterFrameRemap(nt) {
    const s = timelineScene();
    if (!s) return;
    if (typeof CAM !== 'undefined') CAM = s.cameraTimeline;
    s.cam = s.cameraTimeline;
    if (nt !== undefined) {
      s.tk = nt;
      if (typeof TK !== 'undefined') TK = nt;
    }
  }

  window.__timelineFramesInsert = function (at, count, duplicateFrom) {
    if (isNestedEdit()) return;
    const s = timelineScene();
    if (!s) return;
    commitTimelineScene();
    const a = Math.round(+at), c = Math.round(+count);
    const dup = duplicateFrom == null ? null : Math.round(+duplicateFrom);
    window.AvaTimeline.insertFrames(s, a, c, dup);
    commitAfterFrameRemap(remapTkInsert(a, c, dup));
  };
  window.__timelineFramesDelete = function (at) {
    if (isNestedEdit()) return;
    const s = timelineScene();
    if (!s) return;
    commitTimelineScene();
    const a = Math.round(+at);
    window.AvaTimeline.deleteFrame(s, a);
    commitAfterFrameRemap(remapTkDelete(a));
  };
  window.__timelineFramesSwap = function (a, b) {
    if (isNestedEdit()) return;
    const s = timelineScene();
    if (!s) return;
    commitTimelineScene();
    window.AvaTimeline.swapFrames(s, a, b);
    commitAfterFrameRemap(remapTkSwap(Math.round(+a), Math.round(+b)));
  };

  window.__timelineLayerRemap = remapTimelineLayerIndex;
  window.__timelineLayerSwap = swapTimelineLayerIndices;

  function initTimelineUI() {
    const fp = el('framePick');
    const jumpPicker = function () {
      const v = Number(fp && fp.value);
      if (!Number.isFinite(v)) { if (fp) fp.value = String(cur.f + 1); return; }
      timelineGoFrame(v);
    };
    if (fp) {
      fp.onchange = jumpPicker;
      fp.onkeydown = function (e) {
        if (e.key === 'Enter') { e.preventDefault(); jumpPicker(); fp.blur(); }
        else if (e.key === 'Escape') { fp.value = String(cur.f + 1); fp.blur(); }
      };
      fp.onfocus = function () { try { fp.select(); } catch (e) {} };
      fp.onblur = function () {
        if (!Number.isFinite(Number(fp.value)) || Number(fp.value) < 1 || Number(fp.value) > frames.length) {
          fp.value = String(cur.f + 1);
        }
      };
    }
    const bind = function (id, fn) { const b = el(id); if (b) b.onclick = fn; };
    bind('tlKeyAdd', setKeyHere);
    bind('tlKeyDel', deleteKeyHere);
    bind('tlTrackClear', clearTrackHere);
    bind('tlSpanAdd', addSpanFromInputs);
    bind('tlSpanDel', removeSpanHere);
    bind('tlSpanAuto', function () { setSpansModeClick('auto'); });
    bind('tlSpanHold', function () { setSpansModeClick('hold'); });
    ['tlSpanFrom', 'tlSpanTo'].forEach(function (id) {
      const inp = el(id);
      if (!inp) return;
      inp.onkeydown = function (e) {
        if (e.key === 'Enter') { e.preventDefault(); addSpanFromInputs(); }
      };
    });
    _tlUIReady = true;
    refreshTimelineUI();
  }

  window.__timelineAfterBuild = function () { refreshTimelineUI(); };
  window.__timelineOnPlaybackTick = function () { syncTransport(); };
  window.__timelineGoFrame = timelineGoFrame;
  window.__timelineSetKey = setKeyHere;
  window.__timelineAddSpan = addSpanFromInputs;

  function paintAutoKey() {
    const btn = document.getElementById('autoKey');
    if (!btn) return;
    btn.textContent = 'Auto-key: ' + (autoKeyOn ? 'on' : 'off');
    btn.classList.toggle('on', autoKeyOn);
    btn.setAttribute('aria-pressed', autoKeyOn ? 'true' : 'false');
  }

  const _prevUndo = window.__upgradeUndo;
  window.__upgradeUndo = function (h) {
    if (h && h.cmd === 'timeline') {
      restoreTimelineSnap(h.before);
      redo.push(h);
      return true;
    }
    return _prevUndo ? _prevUndo(h) : false;
  };
  const _prevRedo = window.__upgradeRedo;
  window.__upgradeRedo = function (h) {
    if (h && h.cmd === 'timeline') {
      restoreTimelineSnap(h.after);
      hist.push(h);
      return true;
    }
    return _prevRedo ? _prevRedo(h) : false;
  };

  window.__autoKeyOn = function () { return !!autoKeyOn; };
  window.__setAutoKey = function (on) { autoKeyOn = !!on; paintAutoKey(); };
  window.__timelineEdit = timelineEdit;
  window.__commitTimelineScene = commitTimelineScene;
  window.__captureTimeline = captureTimeline;
  window.__restoreTimelineSnap = restoreTimelineSnap;
  window.__pushTimelineHistory = pushTimelineHistory;
  window.__currentLayerMatrix = currentLayerMatrix;
  window.__setLayerMatrixKey = setLayerMatrixKey;
  window.__layerHasTimeline = layerHasTimeline;
  window.__paintAutoKey = paintAutoKey;

  const akBtn = document.getElementById('autoKey');
  if (akBtn) {
    akBtn.onclick = function () {
      autoKeyOn = !autoKeyOn;
      paintAutoKey();
      if (typeof flash === 'function') {
        flash(autoKeyOn
          ? 'Auto-keyframe ON: Move/Rotate/Scale/Spin create timeline keys on the active layer'
          : 'Auto-keyframe off');
      }
    };
    paintAutoKey();
  }

  initTimelineUI();
})();
