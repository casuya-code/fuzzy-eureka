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
  var DEFAULT_PROPS = { x: 0, y: 0, rot: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, rotX: 0, rotY: 0, rotZ3d: 0, zPos: 0, persp3d: 800 };
  var PROP_KEYS = ['x', 'y', 'rot', 'scaleX', 'scaleY', 'skewX', 'skewY', 'opacity'];
  var TRANSFORM_KEYS = ['x', 'y', 'rot', 'scaleX', 'scaleY', 'skewX', 'skewY'];
  /* 2.5D layer transform props (static layer fields m.rotX etc. when no key exists). */
  var LAYER3D_KEYS = ['rotX', 'rotY', 'rotZ3d', 'zPos', 'persp3d'];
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

  /* Filter-stack animation properties use stable string keys: fx.<stackItemId>.<param>.
     They live beside transform props on timeline keys and interpolate as numbers. */
  var FX_PROP_RE = /^fx\.(.+)\.([A-Za-z0-9_]+)$/;
  function isFxProp(k) { return typeof k === 'string' && FX_PROP_RE.test(k); }
  function parseFxProp(k) {
    var m = typeof k === 'string' ? FX_PROP_RE.exec(k) : null;
    return m ? { id: m[1], param: m[2] } : null;
  }
  function fxPropKey(id, param) { return 'fx.' + String(id) + '.' + String(param); }

  function fxValIsColor(v) { return typeof v === 'string' && !!parseColor(v); }
  function fxValIsNumeric(v) {
    if (v == null || typeof v === 'boolean') return false;
    if (typeof v === 'string') {
      var sv = v.trim();
      if (!sv || fxValIsColor(sv)) return false;
    }
    return Number.isFinite(+v);
  }

  /* True when props carry at least one finite numeric or color fx.<id>.<param> value. */
  function hasFxProps(p) {
    if (!p || typeof p !== 'object') return false;
    for (var k in p) {
      if (!Object.prototype.hasOwnProperty.call(p, k) || !isFxProp(k)) continue;
      if (fxValIsNumeric(p[k]) || fxValIsColor(p[k])) return true;
    }
    return false;
  }

  /* List of fx prop keys present on a props object (numeric or color values). */
  function fxPropKeys(p) {
    var out = [];
    if (!p || typeof p !== 'object') return out;
    for (var k in p) {
      if (!Object.prototype.hasOwnProperty.call(p, k) || !isFxProp(k)) continue;
      if (fxValIsNumeric(p[k]) || fxValIsColor(p[k])) out.push(k);
    }
    return out;
  }

  /* True when at least one sampled fx prop targets a stack item param. */
  function fxPropsMatchStack(stack, props) {
    if (!Array.isArray(stack) || !props) return false;
    for (var i = 0; i < stack.length; i++) {
      var it = stack[i];
      if (!it || it.id == null) continue;
      for (var k in props) {
        if (!Object.prototype.hasOwnProperty.call(props, k) || !isFxProp(k)) continue;
        var v = props[k];
        var vNum = fxValIsNumeric(v), vCol = fxValIsColor(v);
        if (!vNum && !vCol) continue;
        var parsed = parseFxProp(k);
        if (!parsed || String(it.id) !== parsed.id) continue;
        if (vNum && typeof it[parsed.param] === 'number') return true;
        if (vCol && typeof it[parsed.param] === 'string' && !!parseColor(it[parsed.param])) return true;
      }
    }
    return false;
  }

  /* Copy a filter stack list and overlay sampled fx.<id>.<param> numeric or color overrides.
     Booleans and unknown item ids are left untouched; the input is not mutated. */
  function applyFxPropsToStack(stack, props) {
    var list = Array.isArray(stack) ? stack.map(function (it) {
      return it && typeof it === 'object' ? Object.assign({}, it) : it;
    }) : [];
    if (!props || typeof props !== 'object') return list;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it || it.id == null) continue;
      var sid = String(it.id);
      for (var k in props) {
        if (!Object.prototype.hasOwnProperty.call(props, k) || !isFxProp(k)) continue;
        var parsed = parseFxProp(k);
        if (!parsed || parsed.id !== sid) continue;
        var v = props[k];
        if (fxValIsNumeric(v) && typeof it[parsed.param] === 'number') it[parsed.param] = +v;
        else if (fxValIsColor(v) && typeof it[parsed.param] === 'string' && parseColor(it[parsed.param])) it[parsed.param] = colorCss(parseColor(v));
      }
    }
    return list;
  }

  function cleanProps(p) {
    var o = {};
    if (!p) return o;
    var k;
    for (var i = 0; i < PROP_KEYS.length; i++) {
      k = PROP_KEYS[i];
      if (p[k] != null && Number.isFinite(+p[k])) o[k] = +p[k];
    }
    for (var d = 0; d < LAYER3D_KEYS.length; d++) {
      k = LAYER3D_KEYS[d];
      if (typeof p[k] === 'boolean') continue;
      if (p[k] != null && Number.isFinite(+p[k])) o[k] = +p[k];
    }
    for (k in p) {
      if (!Object.prototype.hasOwnProperty.call(p, k) || !isFxProp(k)) continue;
      if (typeof p[k] === 'boolean') continue;
      if (fxValIsNumeric(p[k])) o[k] = +p[k];
      else if (fxValIsColor(p[k])) o[k] = colorCss(parseColor(p[k]));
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
      var ar = A ? A[k] : undefined, br = B ? B[k] : undefined;
      var aCol = fxValIsColor(ar), bCol = fxValIsColor(br);
      if (aCol && bCol) { o[k] = lerpColor(ar, br, t); continue; }
      if (aCol || bCol) {
        if (t <= 0) { if (ar !== undefined) o[k] = aCol ? colorCss(parseColor(ar)) : (fxValIsNumeric(ar) ? +ar : undefined); }
        else { if (br !== undefined) o[k] = bCol ? colorCss(parseColor(br)) : (fxValIsNumeric(br) ? +br : undefined); }
        if (o[k] === undefined) o[k] = t < 1 ? ar : br;
        continue;
      }
      var av = (ar != null && Number.isFinite(+ar)) ? +ar : undefined;
      var bv = (br != null && Number.isFinite(+br)) ? +br : undefined;
      if (av !== undefined && bv !== undefined) o[k] = av + (bv - av) * t;
      else if (bv !== undefined) o[k] = bv;
      else if (av !== undefined) o[k] = av;
    }
    return o;
  }

  function parseColor(c) {
    if (typeof c !== 'string') return null;
    var s = c.trim().toLowerCase();
    if (!s) return null;
    var m;
    if (s.charAt(0) === '#') {
      s = s.slice(1);
      if (s.length === 3 || s.length === 4) {
        var r3 = parseInt(s[0] + s[0], 16), g3 = parseInt(s[1] + s[1], 16), b3 = parseInt(s[2] + s[2], 16);
        var a3 = s.length === 4 ? parseInt(s[3] + s[3], 16) / 255 : 1;
        if ([r3, g3, b3, a3].every(Number.isFinite)) return [r3, g3, b3, Math.max(0, Math.min(1, a3))];
        return null;
      }
      if (s.length === 6 || s.length === 8) {
        var r6 = parseInt(s.slice(0, 2), 16), g6 = parseInt(s.slice(2, 4), 16), b6 = parseInt(s.slice(4, 6), 16);
        var a6 = s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1;
        if ([r6, g6, b6, a6].every(Number.isFinite)) return [r6, g6, b6, Math.max(0, Math.min(1, a6))];
        return null;
      }
      return null;
    }
    m = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/.exec(s);
    if (m) {
      var r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
      var a = m[4] == null ? 1 : Number(m[4]);
      if ([r, g, b, a].every(Number.isFinite)) return [Math.round(Math.max(0, Math.min(255, r))), Math.round(Math.max(0, Math.min(255, g))), Math.round(Math.max(0, Math.min(255, b))), Math.max(0, Math.min(1, a))];
    }
    return null;
  }
  function colorCss(col) {
    var r = Math.round(col[0]), g = Math.round(col[1]), b = Math.round(col[2]), a = (col[3] == null ? 1 : col[3]);
    if (a >= 0.999) return '#' + [r, g, b].map(function (v) { return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); }).join('');
    return 'rgba(' + r + ',' + g + ',' + b + ',' + (Math.round(a * 10000) / 10000) + ')';
  }
  function isColorValue(v) { return typeof v === 'string' && !!parseColor(v); }

  function lerpColor(a, b, t) {
    if (a == null) return b;
    if (b == null) return a;
    var pa = parseColor(a), pb = parseColor(b);
    if (!pa || !pb) return t < 1 ? a : b;
    if (t <= 0) return colorCss(pa);
    if (t >= 1) return colorCss(pb);
    return colorCss([
      pa[0] + (pb[0] - pa[0]) * t,
      pa[1] + (pb[1] - pa[1]) * t,
      pa[2] + (pb[2] - pa[2]) * t,
      pa[3] + (pb[3] - pa[3]) * t
    ]);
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
        ease: k.ease != null ? k.ease : undefined,
        mode: (k.mode === 'hold' || k.mode === 'linear' || k.mode === 'bezier') ? k.mode : undefined,
        propEase: (k.propEase && typeof k.propEase==='object') ? Object.assign({}, k.propEase) : undefined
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
  function lerpPropsWithPropEase(a, b, u, ease, propEase){
    var out = Object.assign({}, a || {});
    var keys = {};
    if (a) for (var ak in a) if (Object.prototype.hasOwnProperty.call(a, ak)) keys[ak] = 1;
    if (b) for (var bk in b) if (Object.prototype.hasOwnProperty.call(b, bk)) keys[bk] = 1;
    var pe = (propEase && typeof propEase==='object') ? propEase : null;
    for (var k in keys) {
      if (!Object.prototype.hasOwnProperty.call(keys, k)) continue;
      var ar = a ? a[k] : undefined, br = b ? b[k] : undefined;
      var aCol = fxValIsColor(ar), bCol = fxValIsColor(br);
      var e = pe && pe[k] != null ? evalEase(u, pe[k]) : evalEase(u, ease);
      if (aCol || bCol) {
        if (aCol && bCol) out[k] = lerpColor(ar, br, e);
        else if (aCol) out[k] = colorCss(parseColor(ar));
        else out[k] = colorCss(parseColor(br));
        continue;
      }
      var av = (a && Number.isFinite(+a[k])) ? +a[k] : (DEFAULT_PROPS[k] != null ? DEFAULT_PROPS[k] : 0);
      var bv = (b && Number.isFinite(+b[k])) ? +b[k] : av;
      out[k] = av + (bv - av) * e;
    }
    return out;
  }

  var TWEEN_ROTATE_MODES = ['shortest', 'cw', 'ccw', 'none'];

  function clonePlain(v) {
    if (v == null) return v;
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
  }

  function cleanTweenPath(path) {
    if (!Array.isArray(path)) return [];
    var out = [];
    for (var i = 0; i < path.length; i++) {
      var p = path[i];
      if (!p || !Number.isFinite(+p.x) || !Number.isFinite(+p.y)) continue;
      var q = { x: +p.x, y: +p.y };
      if (p.hIn && Number.isFinite(+p.hIn.x) && Number.isFinite(+p.hIn.y)) q.hIn = { x: +p.hIn.x, y: +p.hIn.y };
      if (p.hOut && Number.isFinite(+p.hOut.x) && Number.isFinite(+p.hOut.y)) q.hOut = { x: +p.hOut.x, y: +p.hOut.y };
      if (p.ease != null) q.ease = clonePlain(p.ease);
      out.push(q);
    }
    return out;
  }

  /* Normalize a tween object config stored on an explicit span (span.tween). */
  function cleanTweenConfig(tw) {
    if (!tw || typeof tw !== 'object') return null;
    var out = {};
    if (typeof tw.rotateDir === 'string' && TWEEN_ROTATE_MODES.indexOf(tw.rotateDir) >= 0) out.rotateDir = tw.rotateDir;
    if (tw.orient) out.orient = true;
    if (Number.isFinite(+tw.orientOffset) && +tw.orientOffset !== 0) out.orientOffset = +tw.orientOffset;
    if (Array.isArray(tw.path)) {
      var pts = cleanTweenPath(tw.path);
      if (pts.length >= 2) out.path = pts;
    }
    if (tw.guideLayer != null && Number.isInteger(+tw.guideLayer) && +tw.guideLayer >= 0) out.guideLayer = +tw.guideLayer;
    return Object.keys(out).length ? out : null;
  }

  /* Convert a vector shape's bezier nodes ([x,y,smooth,hInX,hInY,hOutX,hOutY,kind]) into
     a tween path point list ({x,y,hIn?,hOut?}). Corner nodes get explicit zero handles;
     smooth nodes keep explicit handles when stored, otherwise Catmull-Rom defaults apply. */
  function tweenPathFromVectorShape(shape) {
    var raw = shape && Array.isArray(shape.p) ? shape.p : [];
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var n = raw[i];
      if (!n || !Number.isFinite(+n[0]) || !Number.isFinite(+n[1])) continue;
      var pt = { x: +n[0], y: +n[1] };
      var corner = n[7] === 'corner';
      var hasIn = n.length > 4 && (n[3] || n[4]);
      var hasOut = n.length > 6 && (n[5] || n[6]);
      if (corner) { pt.hIn = { x: 0, y: 0 }; pt.hOut = { x: 0, y: 0 }; }
      else {
        if (hasIn) pt.hIn = { x: +n[3] || 0, y: +n[4] || 0 };
        if (hasOut) pt.hOut = { x: +n[5] || 0, y: +n[6] || 0 };
      }
      out.push(pt);
    }
    return out;
  }

  /* Cubic control points for path segment i. Explicit hOut/hIn offsets win;
     otherwise Catmull-Rom tangents give a smooth path (straight for 2 points). */
  function tweenSegmentControls(points, i) {
    if (!Array.isArray(points)) return null;
    var n = points.length;
    if (i < 0 || i >= n - 1) return null;
    var p0 = points[i], p1 = points[i + 1];
    if (!p0 || !p1) return null;
    var prev = points[Math.max(0, i - 1)] || p0;
    var next = points[Math.min(n - 1, i + 2)] || p1;
    var c1, c2;
    if (p0.hOut && Number.isFinite(+p0.hOut.x) && Number.isFinite(+p0.hOut.y)) c1 = { x: p0.x + +p0.hOut.x, y: p0.y + +p0.hOut.y };
    else c1 = { x: p0.x + (p1.x - prev.x) / 6, y: p0.y + (p1.y - prev.y) / 6 };
    if (p1.hIn && Number.isFinite(+p1.hIn.x) && Number.isFinite(+p1.hIn.y)) c2 = { x: p1.x + +p1.hIn.x, y: p1.y + +p1.hIn.y };
    else c2 = { x: p1.x - (next.x - p0.x) / 6, y: p1.y - (next.y - p0.y) / 6 };
    return { p0: { x: +p0.x, y: +p0.y }, c1: c1, c2: c2, p1: { x: +p1.x, y: +p1.y } };
  }

  /* Sample a tween path at progress u (0..1). Per-point outgoing ease applies inside its segment. */
  function sampleTweenPath(path, u) {
    var pts = Array.isArray(path) ? path : [];
    if (!pts.length) return null;
    if (pts.length === 1) return { x: +pts[0].x || 0, y: +pts[0].y || 0, ang: 0, seg: 0, t: 0, segCount: 0 };
    var segCount = pts.length - 1;
    var uu = clamp01(+u);
    var x = uu * segCount;
    var si = Math.floor(x);
    if (si >= segCount) { si = segCount - 1; x = segCount; }
    var local = x - si;
    var p0 = pts[si];
    var segEase = p0 ? p0.ease : null;
    var lt = segEase != null ? evalEase(clamp01(local), segEase) : clamp01(local);
    if (uu >= 1) { si = segCount - 1; lt = 1; }
    if (uu <= 0) { si = 0; lt = 0; }
    var ctrl = tweenSegmentControls(pts, si);
    if (!ctrl) return null;
    var mt = 1 - lt;
    var b0 = mt * mt * mt, b1 = 3 * mt * mt * lt, b2 = 3 * mt * lt * lt, b3 = lt * lt * lt;
    var px = b0 * ctrl.p0.x + b1 * ctrl.c1.x + b2 * ctrl.c2.x + b3 * ctrl.p1.x;
    var py = b0 * ctrl.p0.y + b1 * ctrl.c1.y + b2 * ctrl.c2.y + b3 * ctrl.p1.y;
    var dx = 3 * mt * mt * (ctrl.c1.x - ctrl.p0.x) + 6 * mt * lt * (ctrl.c2.x - ctrl.c1.x) + 3 * lt * lt * (ctrl.p1.x - ctrl.c2.x);
    var dy = 3 * mt * mt * (ctrl.c1.y - ctrl.p0.y) + 6 * mt * lt * (ctrl.c2.y - ctrl.c1.y) + 3 * lt * lt * (ctrl.p1.y - ctrl.c2.y);
    if (Math.hypot(dx, dy) < 1e-9) { dx = ctrl.p1.x - ctrl.p0.x; dy = ctrl.p1.y - ctrl.p0.y; }
    return { x: px, y: py, ang: Math.atan2(dy, dx), seg: si, t: lt, segCount: segCount };
  }

  /* Accumulated tangent rotation from the path start to progress u (handles loops). */
  function tweenPathTangentDelta(path, u, steps) {
    var n = Math.max(4, steps || 24);
    var uu = clamp01(+u);
    var first = sampleTweenPath(path, 0);
    if (!first) return 0;
    var prev = first.ang, acc = 0;
    for (var i = 1; i <= n; i++) {
      var s = sampleTweenPath(path, uu * (i / n));
      if (!s) continue;
      var d = s.ang - prev;
      acc += Math.atan2(Math.sin(d), Math.cos(d));
      prev = s.ang;
    }
    return acc;
  }

  /* Classic tween rotation helper: shortest / cw / ccw / none. */
  function interpRotDir(a, b, t, mode) {
    a = +a || 0; b = +b || 0;
    var tau = Math.PI * 2;
    var d = b - a;
    if (mode === 'none') return a;
    if (mode === 'cw') { d = ((d % tau) + tau) % tau; return a + d * t; }
    if (mode === 'ccw') { d = -((((-d) % tau) + tau) % tau); return a + d * t; }
    d = (((d + Math.PI) % tau) + tau) % tau - Math.PI;
    return a + d * t;
  }

  /* Apply classic tween control fields (rotation direction, path position, orient to path)
     to an already-eased sampled props object. */
  function applyTweenToSample(props, kaProps, kbProps, u, e, tw) {
    var out = props || {};
    if (!tw || typeof tw !== 'object') return out;
    var a = kaProps || {}, b = kbProps || {};
    if (tw.rotateDir && a.rot != null && b.rot != null) {
      if (tw.rotateDir === 'none') out.rot = +a.rot || 0;
      else out.rot = interpRotDir(a.rot, b.rot, e, tw.rotateDir);
    }
    var pts = cleanTweenPath(tw.path);
    if (pts.length >= 2) {
      var pt = sampleTweenPath(pts, e);
      if (pt) {
        out.x = pt.x; out.y = pt.y;
        if (tw.orient) {
          var baseRot = (a.rot != null) ? +a.rot : 0;
          out.rot = baseRot + tweenPathTangentDelta(pts, e, 24) + ((+tw.orientOffset || 0) * Math.PI / 180);
        }
      }
    }
    return out;
  }

  /* Insert a path point near (x,y). Returns {path, index}; index -1 when outside threshold. */
  function insertTweenPathPoint(path, x, y, threshold) {
    var pts = cleanTweenPath(path);
    if (pts.length < 2) { pts.push({ x: +x, y: +y }); return { path: pts, index: pts.length - 1 }; }
    var segCount = pts.length - 1;
    var best = null;
    var steps = 24;
    for (var si = 0; si < segCount; si++) {
      for (var k = 0; k <= steps; k++) {
        var prog = (si + k / steps) / segCount;
        var s = sampleTweenPath(pts, prog);
        if (!s) continue;
        var d = Math.hypot(s.x - x, s.y - y);
        if (!best || d < best.d) best = { d: d, si: si };
      }
    }
    if (!best) return { path: pts, index: -1 };
    if (threshold != null && best.d > threshold) return { path: pts, index: -1 };
    var np = { x: +x, y: +y };
    pts.splice(best.si + 1, 0, np);
    return { path: pts, index: best.si + 1 };
  }

  function sampleLayerTrack(track, tFloat) {
    if (!track) return null;
    var keys = sortedKeys(track);
    if (!keys.length) return null;
    var t = +tFloat;
    if (!Number.isFinite(t)) t = 0;
    var spans = track.spans;
    if (typeof window !== 'undefined' && window.__interpStepped && window.__interpStepped()) {
      var heldS = lastKeyAtOrBefore(keys, t) || keys[0];
      return heldS ? { props: Object.assign({}, heldS.props), held: true } : null;
    }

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
          var ease = easeFromSpanOrKey(sp, keys);
          var e = evalEase(u, ease);
          var props;
          if (ka.mode === 'hold') {
            props = Object.assign({}, ka.props);
            e = 0;
          } else if (ka.mode === 'linear') {
            props = lerpProps(ka.props, kb.props, u);
            e = u;
          } else {
            props = (ka.propEase && typeof ka.propEase==='object') ? lerpPropsWithPropEase(ka.props, kb.props, u, ease, ka.propEase) : lerpProps(ka.props, kb.props, e);
          }
          if (sp.tween && ka.mode !== 'hold' && ka.mode !== 'linear') props = applyTweenToSample(props, ka.props, kb.props, u, e, cleanTweenConfig(sp.tween));
          return {
            props: props,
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
    var props;
    if (prev.mode === 'hold') {
      props = Object.assign({}, prev.props);
      ee = 0;
    } else if (prev.mode === 'linear') {
      props = lerpProps(prev.props, next.props, uu);
      ee = uu;
    } else {
      props = (prev.propEase && typeof prev.propEase==='object') ? lerpPropsWithPropEase(prev.props, next.props, uu, ease, prev.propEase) : lerpProps(prev.props, next.props, ee);
    }
    return {
      props: props,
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

  /* Sample one numeric property from a layer track (null when no key/value exists). */
  function sampleLayerProp(track, tFloat, prop) {
    var s = sampleLayerTrack(track, tFloat);
    if (!s || !s.props) return null;
    var v = s.props[prop];
    return v != null && Number.isFinite(+v) ? +v : null;
  }

  function sampleCameraKeys(keys, tFloat, defaultEase) {
    if (!Array.isArray(keys) || !keys.length) return null;
    var t = +tFloat;
    if (!Number.isFinite(t)) t = 0;
    if (typeof window !== 'undefined' && window.__interpStepped && window.__interpStepped()) {
      var aS = null;
      for (var is = 0; is < keys.length; is++) { var ks = keys[is]; if (!ks) continue; if (+ks.f <= t) aS = ks; }
      if (!aS) aS = keys[0];
      var baseS = { x: +aS.x, y: +aS.y, z: +aS.z, a: +aS.a || 0, rx: +aS.rx || 0, ry: +aS.ry || 0, persp: (aS.persp != null && Number.isFinite(+aS.persp)) ? +aS.persp : 800 };
      if (aS.tint != null) baseS.tint = aS.tint;
      if (aS.attachedLayer != null) baseS.attachedLayer = aS.attachedLayer;
      return baseS;
    }
    var a = null, b = null;
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!k) continue;
      if (+k.f <= t) a = k;
      if (+k.f >= t && !b) b = k;
    }
    if (!a) a = keys[0];
    if (!b || a === b) {
      var base = { x: +a.x, y: +a.y, z: +a.z, a: +a.a || 0, rx: +a.rx || 0, ry: +a.ry || 0, persp: (a.persp != null && Number.isFinite(+a.persp)) ? +a.persp : 800 };
      if (a.tint != null) base.tint = a.tint;
      if (a.attachedLayer != null) base.attachedLayer = a.attachedLayer;
      return base;
    }
    var u = (t - (+a.f)) / (((+b.f) - (+a.f)) || 1);
    u = clamp01(u);
    var m = (a.e != null ? a.e : (defaultEase != null ? defaultEase : 0));
    if (typeof m === 'string' && m !== '' && !isNaN(+m)) m = +m;
    var ee = evalEase(u, m);
    var _pa = (a.persp != null && Number.isFinite(+a.persp)) ? +a.persp : 800;
    var _pb = (b.persp != null && Number.isFinite(+b.persp)) ? +b.persp : 800;
    var out = {
      x: (+a.x) + ((+b.x) - (+a.x)) * ee,
      y: (+a.y) + ((+b.y) - (+a.y)) * ee,
      z: (+a.z) + ((+b.z) - (+a.z)) * ee,
      a: (+a.a || 0) + (((+b.a || 0)) - (+a.a || 0)) * ee,
      rx: (+a.rx || 0) + (((+b.rx || 0)) - (+a.rx || 0)) * ee,
      ry: (+a.ry || 0) + (((+b.ry || 0)) - (+a.ry || 0)) * ee,
      persp: _pa + (_pb - _pa) * ee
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
    if (prev && (prev.mode === 'hold' || prev.mode === 'linear' || prev.mode === 'bezier')) key.mode = prev.mode;
    if (prev && prev.propEase && typeof prev.propEase === 'object') key.propEase = Object.assign({}, prev.propEase);
    var replaced = false;
    for (var i = 0; i < tr.keyframes.length; i++) {
      if (+tr.keyframes[i].f === +f) { tr.keyframes[i] = key; replaced = true; break; }
    }
    if (!replaced) tr.keyframes.push(key);
    tr.keyframes.sort(function (a, b) { return (+a.f) - (+b.f); });
    return key;
  }

  /* Keyframe interpolation mode: 'auto' uses the key/segment ease, 'linear' forces
     linear interpolation for the outgoing segment, 'hold' keeps the key value until
     the next key. Returns the updated key, or null when no key exists at frame f. */
  function setLayerKeyMode(scene, layerId, f, mode) {
    var key = layerKeyAt(scene, layerId, f);
    if (!key) return null;
    if (mode === 'hold' || mode === 'linear' || mode === 'bezier') key.mode = mode;
    else delete key.mode;
    return key;
  }

  function removeLayerKey(scene, layerId, f) {
    var tr = getLayerTrack(scene, layerId);
    if (!tr || !Array.isArray(tr.keyframes)) return false;
    var before = tr.keyframes.length;
    tr.keyframes = tr.keyframes.filter(function (k) { return +k.f !== +f; });
    return tr.keyframes.length !== before;
  }

  /* Set easing on the key at frame f and on explicit outgoing spans starting at f.
     Returns false when there is no key at that frame. */
  function setLayerEase(scene, layerId, f, ease) {
    var key = layerKeyAt(scene, layerId, f);
    if (!key) return false;
    function copyEase(e) {
      if (e && typeof e === 'object') { try { return JSON.parse(JSON.stringify(e)); } catch (err) { return e; } }
      return e;
    }
    key.ease = copyEase(ease);
    if (key.mode === 'hold' || key.mode === 'linear') delete key.mode;
    var tr = getLayerTrack(scene, layerId);
    if (tr && Array.isArray(tr.spans)) {
      for (var i = 0; i < tr.spans.length; i++) {
        var sp = tr.spans[i];
        if (sp && +sp.from === +f) sp.ease = copyEase(ease);
      }
    }
    return true;
  }

  function setLayerSpan(scene, layerId, from, to, kind, ease, tween) {
    if (!scene) return null;
    if (!scene.layerTimeline || typeof scene.layerTimeline !== 'object') scene.layerTimeline = {};
    var tr = ensureTrack(scene.layerTimeline, layerId);
    if (!Array.isArray(tr.spans)) tr.spans = [];
    var a = +from, b = +to;
    if (b < a) { var t=a; a=b; b=t; }
    a = Math.max(0, Math.round(a));
    b = Math.max(0, Math.round(b));
    if (b <= a) return null;
    var kindNorm = SPAN_KINDS.indexOf(kind) >= 0 ? kind : 'motion';
    var existingTween = null;
    for (var ei = 0; ei < tr.spans.length; ei++) {
      var ex = tr.spans[ei]; if (!ex) continue;
      if (+ex.from === a && +ex.to === b && (ex.kind||'motion') === kindNorm && ex.tween) { existingTween = clonePlain(ex.tween); break; }
    }
    var span = {
      from: a,
      to: b,
      kind: kindNorm
    };
    if (ease != null) span.ease = ease;
    var tw = cleanTweenConfig(tween) || existingTween;
    if (tw) span.tween = tw;
    // Conflict tuning: remove overlapping/duplicate spans so the new span is deterministic.
    tr.spans = tr.spans.filter(function (s) {
      if (!s) return false;
      var sf=+s.from, st=+s.to;
      return !(Math.max(sf,a) < Math.min(st,b));
    });
    tr.spans.push(span);
    tr.spans.sort(function (a, b) { return (+a.from) - (+b.from) || (+a.to)-(+b.to); });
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

  function remapLayerSpanEndpoints(scene, layerId, frameMap) {
    var tr = getLayerTrack(scene, layerId);
    if (!tr || !Array.isArray(tr.spans) || !tr.spans.length) return false;
    var changed = false;
    for (var i=0;i<tr.spans.length;i++){
      var sp = tr.spans[i]; if(!sp) continue;
      var from = +sp.from, to = +sp.to;
      if (frameMap && frameMap.has(from)) { sp.from = +frameMap.get(from); changed = true; }
      if (frameMap && frameMap.has(to)) { sp.to = +frameMap.get(to); changed = true; }
      if (+sp.from > +sp.to) { var t=sp.from; sp.from=sp.to; sp.to=t; changed=true; }
      if (+sp.from === +sp.to) { tr.spans.splice(i,1); i--; changed=true; }
    }
    if (!tr.spans.length) delete tr.spans;
    return changed;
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

  /* True when a props object carries at least one finite 2.5D layer transform value. */
  function has3DProps(p) {
    if (!p) return false;
    for (var i = 0; i < LAYER3D_KEYS.length; i++) {
      var k = LAYER3D_KEYS[i];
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
    if (existing && existing.props) {
      // Keep non-transform props (opacity, animated fx.<id>.<param>) on this key.
      for (var k in existing.props) {
        if (!Object.prototype.hasOwnProperty.call(existing.props, k)) continue;
        if (props[k] != null) continue;
        if (k !== 'opacity' && !isFxProp(k) && LAYER3D_KEYS.indexOf(k) < 0) continue;
        if (existing.props[k] != null && fxValIsNumeric(existing.props[k])) props[k] = +existing.props[k];
        else if (existing.props[k] != null && fxValIsColor(existing.props[k])) props[k] = colorCss(parseColor(existing.props[k]));
      }
    }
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
    return insertFramesAt(scene, at, count, duplicateFrom);
  }

  /* General insert (range UI): allows at = 0 so frames can be inserted before
     the first frame as well as after it. */
  function insertFramesAt(scene, at, count, duplicateFrom) {
    at = Math.round(+at);
    count = Math.round(+count);
    if (!scene || !Number.isFinite(at) || at < 0 || !Number.isFinite(count) || count < 1) return false;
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

  /* Delete an inclusive frame range [from, to]. Equivalent to deleting the frames
     left-to-right: keys inside the range drop, later keys shift left, spans shrink or
     drop consistently with deleteFrame(), and explicit spans arrays stay explicit. */
  function deleteFrameRange(scene, from, to) {
    from = Math.round(+from);
    to = Math.round(+to);
    if (!scene || !Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to < from) return false;
    var len = to - from + 1;
    for (var i = 0; i < len; i++) deleteFrame(scene, from);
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

  /* Reorder frames using an explicit permutation of old frame indices
     (newOrder[pos] === oldIndex). Keys, spans, camera keys, FX/flash markers and
     captions are remapped so they stay attached to their frames. */
  function reorderFrames(scene, order) {
    if (!scene || !Array.isArray(order) || !order.length) return false;
    var n = order.length;
    var map = {};
    for (var i = 0; i < n; i++) {
      var o = Math.round(+order[i]);
      if (!Number.isFinite(o) || o < 0 || o >= n || Object.prototype.hasOwnProperty.call(map, o)) return false;
      map[o] = i;
    }
    function mapF(f) {
      f = Math.round(+f);
      return Object.prototype.hasOwnProperty.call(map, f) ? map[f] : f;
    }
    eachLayerTrack(scene, function (tr) {
      if (Array.isArray(tr.keyframes)) {
        for (var ki = 0; ki < tr.keyframes.length; ki++) {
          var k = tr.keyframes[ki];
          if (k && Number.isFinite(+k.f)) k.f = mapF(+k.f);
        }
        sortKeysByF(tr.keyframes);
      }
      if (Array.isArray(tr.spans)) {
        for (var si = 0; si < tr.spans.length; si++) {
          var sp = tr.spans[si];
          if (!sp) continue;
          var a = mapF(+sp.from), b = mapF(+sp.to);
          sp.from = Math.min(a, b);
          sp.to = Math.max(a, b);
        }
        tr.spans.sort(function (p, q) { return (+p.from) - (+q.from) || (+p.to) - (+q.to); });
      }
    });
    var cam = sceneCamera(scene);
    for (var ci = 0; ci < cam.length; ci++) {
      if (cam[ci] && Number.isFinite(+cam[ci].f)) cam[ci].f = mapF(+cam[ci].f);
    }
    sortKeysByF(cam);
    if (Array.isArray(scene.fx)) {
      for (var fi = 0; fi < scene.fx.length; fi++) {
        if (scene.fx[fi] && Number.isFinite(+scene.fx[fi].f)) scene.fx[fi].f = mapF(+scene.fx[fi].f);
      }
      scene.fx.sort(function (p, q) { return (+p.f) - (+q.f); });
    }
    if (Array.isArray(scene.flashes)) {
      for (var li = 0; li < scene.flashes.length; li++) {
        if (scene.flashes[li] && Number.isFinite(+scene.flashes[li].f)) scene.flashes[li].f = mapF(+scene.flashes[li].f);
      }
      scene.flashes.sort(function (p, q) { return (+p.f) - (+q.f); });
    }
    if (Array.isArray(scene.caps)) {
      for (var pi = 0; pi < scene.caps.length; pi++) {
        var c = scene.caps[pi];
        if (!c) continue;
        if (Number.isFinite(+c.a) && Number.isFinite(+c.b)) {
          var na = mapF(+c.a), nb = mapF(+c.b);
          c.a = Math.min(na, nb);
          c.b = Math.max(na, nb);
        }
      }
    }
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
    LAYER3D_KEYS: LAYER3D_KEYS,
    has3DProps: has3DProps,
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
    lerpColor: lerpColor,
    parseColor: parseColor,
    colorCss: colorCss,
    isColorValue: isColorValue,
    isFxProp: isFxProp,
    parseFxProp: parseFxProp,
    fxPropKey: fxPropKey,
    hasFxProps: hasFxProps,
    fxPropKeys: fxPropKeys,
    fxPropsMatchStack: fxPropsMatchStack,
    applyFxPropsToStack: applyFxPropsToStack,
    hasTransformProps: hasTransformProps,
    fullPropsFromMatrix: fullPropsFromMatrix,
    layerMatrixAt: layerMatrixAt,
    snapshotTimelines: snapshotTimelines,
    restoreTimelines: restoreTimelines,
    sampleLayerTrack: sampleLayerTrack,
    sampleLayer: sampleLayer,
    sampleLayerProp: sampleLayerProp,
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
    setLayerEase: setLayerEase,
    setLayerKeyMode: setLayerKeyMode,
    setLayerSpan: setLayerSpan,
    removeLayerSpan: removeLayerSpan,
    removeLayerSpansAt: removeLayerSpansAt,
    remapLayerSpanEndpoints: remapLayerSpanEndpoints,
    setLayerSpansMode: setLayerSpansMode,
    clearLayerTrack: clearLayerTrack,
    cleanTweenConfig: cleanTweenConfig,
    tweenPathFromVectorShape: tweenPathFromVectorShape,
    sampleTweenPath: sampleTweenPath,
    insertTweenPathPoint: insertTweenPathPoint,
    interpRotDir: interpRotDir,
    applyTweenToSample: applyTweenToSample,
    insertFrames: insertFrames,
    insertFrameRange: insertFramesAt,
    deleteFrame: deleteFrame,
    deleteFrameRange: deleteFrameRange,
    swapFrames: swapFrames,
    reorderFrames: reorderFrames,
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
    if (window.__procBlock && window.__procBlock()) return;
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

  /* Set/update an fx.<itemId>.<param> animation value on the active layer key at frame fi.
     Existing transform, opacity and other fx props on that key are preserved. Undoable. */
  function setLayerFxParamKey(fi, layerId, itemId, param, value, label) {
    const s = timelineScene();
    if (!s || !window.AvaTimeline) return null;
    if (itemId == null || param == null) return null;
    let val;
    if (typeof value === 'string' && /^(#|rgba?\()/i.test(value.trim())) {
      const pc = window.AvaTimeline.parseColor ? window.AvaTimeline.parseColor(value) : null;
      val = pc && window.AvaTimeline.colorCss ? window.AvaTimeline.colorCss(pc) : (pc ? value : null);
      if (!val) return null;
    } else {
      val = +value;
      if (!Number.isFinite(val)) return null;
    }
    const propKey = window.AvaTimeline.fxPropKey(itemId, param);
    let out = null;
    runTimelineEdit(label || ('Key filter ' + param), function () {
      const existing = window.AvaTimeline.layerKeyAt(s, layerId, fi);
      let props;
      if (existing && existing.props) props = Object.assign({}, existing.props);
      else props = window.AvaTimeline.fullPropsFromMatrix(currentLayerMatrix(layerId, fi));
      props[propKey] = val;
      const ease = existing && existing.ease != null ? existing.ease : undefined;
      out = window.AvaTimeline.setLayerKey(s, layerId, fi, props, ease);
      return out;
    });
    if (out && typeof sync === 'function') sync();
    return out;
  }

  /* Remove a single fx.<itemId>.<param> prop from the active layer key at frame fi.
     Drops the key entirely when no props remain. Undoable. Returns true when removed. */
  function removeLayerFxParamKey(fi, layerId, itemId, param, label) {
    const s = timelineScene();
    if (!s || !window.AvaTimeline) return false;
    const propKey = window.AvaTimeline.fxPropKey(itemId, param);
    const existing = window.AvaTimeline.layerKeyAt(s, layerId, fi);
    if (!existing || !existing.props || existing.props[propKey] == null) return false;
    let removed = false;
    runTimelineEdit(label || ('Remove filter key ' + param), function () {
      const key = window.AvaTimeline.layerKeyAt(s, layerId, fi);
      if (!key || !key.props || key.props[propKey] == null) return;
      delete key.props[propKey];
      removed = true;
      if (!Object.keys(key.props).length) window.AvaTimeline.removeLayerKey(s, layerId, fi);
    });
    if (removed && typeof sync === 'function') sync();
    return removed;
  }

  function layerFxParamKeyAt(fi, layerId, itemId, param) {
    const s = timelineScene();
    if (!s || !window.AvaTimeline) return null;
    const key = window.AvaTimeline.layerKeyAt(s, layerId, fi);
    const propKey = window.AvaTimeline.fxPropKey(itemId, param);
    if (!key || !key.props || key.props[propKey] == null) return null;
    const v = key.props[propKey];
    if (typeof v === 'string' && window.AvaTimeline.isColorValue && window.AvaTimeline.isColorValue(v)) return v;
    if (!Number.isFinite(+v)) return null;
    return +v;
  }
  window.__tlSetFxParamKey = setLayerFxParamKey;
  window.__tlRemoveFxParamKey = removeLayerFxParamKey;
  window.__tlFxParamKeyAt = layerFxParamKeyAt;

  /* Generic layer-property key helpers (2.5D layer transform props: rotX/rotY/rotZ3d/zPos/persp3d).
     Same undo/key semantics as the fx prop helpers; preserves other props on the key. */
  function setLayerPropKey(fi, layerId, prop, value, label) {
    const s = timelineScene();
    if (!s || !window.AvaTimeline || !prop) return null;
    const val = +value;
    if (!Number.isFinite(val)) return null;
    let out = null;
    runTimelineEdit(label || ('Key ' + prop), function () {
      const existing = window.AvaTimeline.layerKeyAt(s, layerId, fi);
      let props;
      if (existing && existing.props) props = Object.assign({}, existing.props);
      else props = window.AvaTimeline.fullPropsFromMatrix(currentLayerMatrix(layerId, fi));
      // 3D layer props are stored as a complete set on each key so sparse keys never jump.
      if (window.AvaTimeline.LAYER3D_KEYS.indexOf(prop) >= 0) {
        const li = (typeof cur !== 'undefined' && cur) ? cur.l : layerId;
        const layer = (typeof LM !== 'undefined' && LM) ? LM[li] : null;
        for (const k3 of window.AvaTimeline.LAYER3D_KEYS) {
          if (k3 === prop) continue;
          if (props[k3] != null && Number.isFinite(+props[k3])) continue;
          const base = (layer && layer[k3] != null && Number.isFinite(+layer[k3])) ? +layer[k3] : (k3 === 'persp3d' ? 800 : 0);
          props[k3] = layerPropValueAt(fi, layerId, k3, base);
        }
        if (props.persp3d == null) props.persp3d = 800;
      }
      props[prop] = val;
      const ease = existing && existing.ease != null ? existing.ease : undefined;
      out = window.AvaTimeline.setLayerKey(s, layerId, fi, props, ease);
      return out;
    });
    if (out && typeof sync === 'function') sync();
    return out;
  }
  function removeLayerPropKey(fi, layerId, prop, label) {
    const s = timelineScene();
    if (!s || !window.AvaTimeline || !prop) return false;
    const existing = window.AvaTimeline.layerKeyAt(s, layerId, fi);
    if (!existing || !existing.props || existing.props[prop] == null) return false;
    let removed = false;
    runTimelineEdit(label || ('Remove ' + prop + ' key'), function () {
      const key = window.AvaTimeline.layerKeyAt(s, layerId, fi);
      if (!key || !key.props || key.props[prop] == null) return;
      delete key.props[prop];
      removed = true;
      if (!Object.keys(key.props).length) window.AvaTimeline.removeLayerKey(s, layerId, fi);
    });
    if (removed && typeof sync === 'function') sync();
    return removed;
  }
  function layerPropKeyAt(fi, layerId, prop) {
    const s = timelineScene();
    if (!s || !window.AvaTimeline) return null;
    const key = window.AvaTimeline.layerKeyAt(s, layerId, fi);
    if (!key || !key.props || key.props[prop] == null || !Number.isFinite(+key.props[prop])) return null;
    return +key.props[prop];
  }
  function layerPropValueAt(fi, layerId, prop, fallback) {
    const s = timelineScene();
    const v = (s && window.AvaTimeline) ? window.AvaTimeline.sampleLayerProp(window.AvaTimeline.getLayerTrack(s, layerId), fi, prop) : null;
    return (v != null && Number.isFinite(+v)) ? +v : fallback;
  }
  window.__tlSetPropKey = setLayerPropKey;
  window.__tlRemovePropKey = removeLayerPropKey;
  window.__tlPropKeyAt = layerPropKeyAt;
  window.__tlPropValueAt = layerPropValueAt;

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
      return !!(LM && LM[cur.l] && (LM[cur.l].type==='rig'||LM[cur.l].type==='bone'));
    } catch (e) { return false; }
  }
  function canTimelineEdit() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof pre === 'function' && pre()) return false;
    return !!(typeof frames !== 'undefined' && frames && frames.length &&
      typeof LM !== 'undefined' && LM && LM[cur.l]);
  }
  function selectedEase() {
    const sel = el('tlEase');
    const v = sel ? sel.value : 'linear';
    if (v === 'custom') {
      const n = (id, d) => { const e = el(id); const x = e ? +e.value : d; return Number.isFinite(x) ? x : d; };
      return { type: 'cubic-bezier', x1: Math.max(0, Math.min(1, n('tlEaseX1', 0.42))), y1: n('tlEaseY1', 0), x2: Math.max(0, Math.min(1, n('tlEaseX2', 0.58))), y2: n('tlEaseY2', 1) };
    }
    return ['linear', 'easeinout', 'easeout', 'easein', 'hold'].indexOf(v) >= 0 ? v : 'linear';
  }
  function easeLabel(ease) {
    if (ease && typeof ease === 'object' && ease.type === 'cubic-bezier') return 'cubic(' + (+ease.x1).toFixed(2) + ',' + (+ease.y1).toFixed(2) + ',' + (+ease.x2).toFixed(2) + ',' + (+ease.y2).toFixed(2) + ')';
    return String(ease == null ? 'linear' : ease);
  }
  function selectedSpanKind() {
    const sel = el('tlSpanKind');
    const v = sel ? sel.value : 'motion';
    return window.AvaTimeline.SPAN_KINDS.indexOf(v) >= 0 ? v : 'motion';
  }

  /* Same as timelineEdit() but reports whether a history command was pushed. */
  function runTimelineEdit(label, fn) {
    if (window.__procBlock && window.__procBlock()) return { res: undefined, changed: false };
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
      const isRigLayer = !!(LM[cur.l] && ((LM[cur.l].type==='rig'||LM[cur.l].type==='bone') || (typeof isRig === 'function' && isRig(cur.l))));
      const hasRigKey = isRigLayer && !!(frames[i] && frames[i].rig && frames[i].rig[cur.l]);
      if (fm.rg) fm.rg.classList.toggle('on', hasRigKey);
      if (hasRigKey) { notes.push('rig pose key'); any = true; }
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
    try{ syncTweenControlsFromSpan(explicitSpanCovering(tr, cur.f) || selectedSpanFromInputs()); }catch(_){ }
  }

  function refreshTimelineUI() {
    if (!_tlUIReady) return;
    if (typeof frames === 'undefined' || typeof LM === 'undefined' || typeof cur === 'undefined' || !cur) return;
    decorateFrameCards();
    updateTimelinePanel();
    syncTransport();
    refreshMotionEditor();
  }

  /* -----------------------------------------------------------------------
     Phase 4 UI: motion editor graph for the active layer + selected property.
  ----------------------------------------------------------------------- */
  let _meGeom = null;
  let _meDrag = null;
  let _meSel = new Set();
  let _meBox = null;
  const ME_PROPS = [
    { k: 'x', label: 'X', step: 1, min: null, max: null, digits: 2 },
    { k: 'y', label: 'Y', step: 1, min: null, max: null, digits: 2 },
    { k: 'rot', label: 'Rotation', step: 1, min: null, max: null, digits: 2 },
    { k: 'scaleX', label: 'Scale X', step: 0.01, min: null, max: null, digits: 2 },
    { k: 'scaleY', label: 'Scale Y', step: 0.01, min: null, max: null, digits: 2 },
    { k: 'opacity', label: 'Opacity', step: 0.05, min: 0, max: 1, digits: 2 },
    { k: 'rotX', label: 'Rotate X (3D)', step: 1, min: -180, max: 180, digits: 2 },
    { k: 'rotY', label: 'Rotate Y (3D)', step: 1, min: -180, max: 180, digits: 2 },
    { k: 'rotZ3d', label: 'Rotate Z (3D)', step: 1, min: -180, max: 180, digits: 2 },
    { k: 'zPos', label: 'Z position', step: 1, min: -2000, max: 2000, digits: 2 },
    { k: 'persp3d', label: 'Perspective', step: 10, min: 120, max: 4000, digits: 2 }
  ];

  function meMeta(prop) {
    for (let i = 0; i < ME_PROPS.length; i++) if (ME_PROPS[i].k === prop) return ME_PROPS[i];
    return ME_PROPS[0];
  }
  function mePropDefault(prop) {
    if (prop === 'persp3d') return 800;
    return (prop === 'opacity' || prop === 'scaleX' || prop === 'scaleY') ? 1 : 0;
  }
  function meRawToDisp(prop, v) { return prop === 'rot' ? (+v) * 180 / Math.PI : +v; }
  function meDispToRaw(prop, v) { return prop === 'rot' ? (+v) * Math.PI / 180 : +v; }
  function meFmt(prop, v, withUnit) {
    const m = meMeta(prop);
    const n = Number.isFinite(+v) ? +v : 0;
    let out = String(+n.toFixed(m.digits));
    if (withUnit && prop === 'rot') out += '\u00b0';
    return out;
  }
  function meInputValue(prop, v) {
    const digits = (prop === 'opacity' || prop === 'scaleX' || prop === 'scaleY') ? 3 : 2;
    return String(+((Number.isFinite(+v) ? +v : 0)).toFixed(digits));
  }
  function motionSelectedProp() {
    const sel = el('meProp');
    const v = sel ? sel.value : 'x';
    for (let i = 0; i < ME_PROPS.length; i++) if (ME_PROPS[i].k === v) return v;
    return 'x';
  }
  function motionEditorOpen() {
    const app = el('app');
    return !!(app && app.classList.contains('me-open'));
  }
  function motionEditorEditable() {
    if (isNestedEdit()) return false;
    if (typeof frames === 'undefined' || !frames || !frames.length) return false;
    if (typeof cur === 'undefined' || !cur) return false;
    if (typeof LM === 'undefined' || !LM || !LM[cur.l]) return false;
    if (timelineRig()) return false;
    return true;
  }
  function motionActionAllowed() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (isNestedEdit()) return false;
    if (typeof frames === 'undefined' || !frames || !frames.length || typeof LM === 'undefined' || !LM || !LM[cur.l]) return false;
    if (timelineRig()) {
      notify('Rig layers use pose keyframes (Keyframe pose), not transform timeline keys');
      return false;
    }
    if (typeof pre === 'function' && pre()) return false;
    return true;
  }
  function meTrackKeys(tr) {
    if (!tr || !Array.isArray(tr.keyframes)) return [];
    const out = [];
    for (let i = 0; i < tr.keyframes.length; i++) {
      const k = tr.keyframes[i];
      if (k && Number.isFinite(+k.f)) out.push(k);
    }
    out.sort(function (a, b) { return (+a.f) - (+b.f); });
    return out;
  }
  function meKeyAt(tr, f) {
    if (!tr || !Array.isArray(tr.keyframes)) return null;
    for (let i = 0; i < tr.keyframes.length; i++) {
      const k = tr.keyframes[i];
      if (k && +k.f === +f) return k;
    }
    return null;
  }
  function meValueAtFrame(tr, prop, f) {
    const key = meKeyAt(tr, f);
    if (key && key.props && key.props[prop] != null && Number.isFinite(+key.props[prop])) return +key.props[prop];
    const samp = tr ? window.AvaTimeline.sampleLayerTrack(tr, f) : null;
    if (samp && samp.props && samp.props[prop] != null && Number.isFinite(+samp.props[prop])) return +samp.props[prop];
    if (prop === 'opacity') return 1;
    if (window.AvaTimeline.LAYER3D_KEYS.indexOf(prop) >= 0 && typeof LM !== 'undefined' && LM && LM[cur.l] && LM[cur.l][prop] != null && Number.isFinite(+LM[cur.l][prop])) return +LM[cur.l][prop];
    if (prop === 'persp3d') return 800;
    if (typeof cur !== 'undefined' && cur && typeof frames !== 'undefined' && frames[f] && frames[f].c && frames[f].c[cur.l]) {
      try {
        const p = window.AvaTimeline.fullPropsFromMatrix(currentLayerMatrix(cur.l, f));
        if (p && p[prop] != null && Number.isFinite(+p[prop])) return +p[prop];
      } catch (e) {}
    }
    return mePropDefault(prop);
  }
  function meGraphRawAt(tr, prop, t) {
    if (!tr) return null;
    const s = window.AvaTimeline.sampleLayerTrack(tr, t);
    if (!s) return null;
    let v = s.props ? s.props[prop] : null;
    if (v == null || !Number.isFinite(+v)) v = mePropDefault(prop);
    return +v;
  }
  function meGraphMode() {
    const sel = el('meGraphMode');
    return (sel && sel.value === 'speed') ? 'speed' : 'value';
  }
  /* Speed graph: display-unit change per frame (central difference, clamped at range edges). */
  function meGraphSpeedAt(tr, prop, t, maxT) {
    if (!tr) return null;
    const mt = Number.isFinite(+maxT) ? +maxT : 0;
    const h = 0.5;
    const a = Math.max(0, Math.min(mt, t - h));
    const b = Math.max(0, Math.min(mt, t + h));
    if (b - a < 1e-6) return 0;
    const va = meRawToDisp(prop, meGraphRawAt(tr, prop, a));
    const vb = meRawToDisp(prop, meGraphRawAt(tr, prop, b));
    return (vb - va) / (b - a);
  }
  function easeToControl(ease) {
    const out = { sel: 'linear', x1: 0.42, y1: 0, x2: 0.58, y2: 1 };
    if (ease == null) return out;
    if (typeof ease === 'number') {
      out.sel = ease === 1 ? 'easeinout' : ease === 2 ? 'easeout' : ease === 3 ? 'hold' : 'linear';
      return out;
    }
    if (typeof ease === 'string') {
      const k = ease.toLowerCase();
      if (k === 'easeinout' || k === 'inout' || k === 'smooth') out.sel = 'easeinout';
      else if (k === 'easeout' || k === 'out') out.sel = 'easeout';
      else if (k === 'easein' || k === 'in') out.sel = 'easein';
      else if (k === 'step' || k === 'hold') out.sel = 'hold';
      else out.sel = 'linear';
      return out;
    }
    if (typeof ease === 'object') {
      let x1, y1, x2, y2;
      if (Array.isArray(ease.points) && ease.points.length === 4) {
        x1 = +ease.points[0]; y1 = +ease.points[1]; x2 = +ease.points[2]; y2 = +ease.points[3];
      } else if ([ease.p1x, ease.p1y, ease.p2x, ease.p2y].every(function (v) { return Number.isFinite(+v); })) {
        x1 = +ease.p1x; y1 = +ease.p1y; x2 = +ease.p2x; y2 = +ease.p2y;
      } else if ([ease.x1, ease.y1, ease.x2, ease.y2].every(function (v) { return Number.isFinite(+v); })) {
        x1 = +ease.x1; y1 = +ease.y1; x2 = +ease.x2; y2 = +ease.y2;
      }
      if ([x1, y1, x2, y2].every(function (v) { return Number.isFinite(+v); })) {
        out.sel = 'custom'; out.x1 = x1; out.y1 = y1; out.x2 = x2; out.y2 = y2;
      }
    }
    return out;
  }
  function easeForKey(tr, key) {
    if (!key) return 'linear';
    const f = +key.f;
    if (tr && Array.isArray(tr.spans)) {
      let covering = null;
      for (let i = 0; i < tr.spans.length; i++) {
        const sp = tr.spans[i];
        if (!sp) continue;
        if (+sp.from === f) return sp.ease != null ? sp.ease : (key.ease != null ? key.ease : 'linear');
        if (+sp.from <= f && f < +sp.to && !covering) covering = sp;
      }
      if (covering && covering.ease != null) return covering.ease;
    }
    return key.ease != null ? key.ease : 'linear';
  }
  function selectedMotionEase() {
    const sel = el('meEase');
    const v = sel ? sel.value : 'linear';
    if (v === 'custom') {
      const n = function (id, d) { const e = el(id); const x = e ? +e.value : d; return Number.isFinite(x) ? x : d; };
      return {
        type: 'cubic-bezier',
        x1: Math.max(0, Math.min(1, n('meEaseX1', 0.42))),
        y1: Math.max(-2, Math.min(2, n('meEaseY1', 0))),
        x2: Math.max(0, Math.min(1, n('meEaseX2', 0.58))),
        y2: Math.max(-2, Math.min(2, n('meEaseY2', 1)))
      };
    }
    return ['linear', 'easeinout', 'easeout', 'easein', 'hold'].indexOf(v) >= 0 ? v : 'linear';
  }
  function syncMotionEaseUI(editableOverride) {
    const editable = editableOverride === undefined ? motionEditorEditable() : !!editableOverride;
    const sel = el('meEase');
    const box = el('meEaseCustom');
    const custom = !!(sel && sel.value === 'custom');
    if (box) box.style.display = custom ? 'inline-flex' : 'none';
    if (sel) sel.disabled = !editable;
    ['meEaseX1', 'meEaseY1', 'meEaseX2', 'meEaseY2'].forEach(function (id) {
      const inp = el(id);
      if (inp) inp.disabled = !editable;
    });
    const eg = el('meEaseGraph');
    if (eg) { eg.style.opacity = editable ? '1' : '0.45'; eg.style.pointerEvents = editable ? 'auto' : 'none'; }
    const cp = el('meEaseCopy'); if (cp) cp.disabled = !editable;
    const ps = el('meEasePaste'); if (ps) ps.disabled = !editable;
    const pc = el('mePropEaseClr'); if (pc) pc.disabled = !editable;
    const pca = el('mePropEaseClrAll'); if (pca) pca.disabled = !editable;
    const pcall = el('meCurveAll'); if (pcall) pcall.disabled = !editable;
    ['mePropPreset', 'meCurveCopy', 'meCurvePaste', 'meKeyMode'].forEach(function (id) {
      const ctl = el(id); if (ctl) ctl.disabled = !editable;
    });
    const pcl = el('mePropCurveList');
    if (pcl) {
      const seg = meCurrentSegment();
      const pe = (seg && seg.a && seg.a.propEase && typeof seg.a.propEase==='object') ? seg.a.propEase : null;
      const keys = pe ? Object.keys(pe).filter(k=>pe[k]!=null) : [];
      const curProp = motionSelectedProp();
      const opts = ['<option value="">(none)</option>'].concat(keys.map(k=>'<option value="'+k+'">'+k+(k===curProp?' *':'')+'</option>'));
      const nextHtml = opts.join('');
      if (pcl.innerHTML !== nextHtml) pcl.innerHTML = nextHtml;
      pcl.value = keys.includes(curProp) ? curProp : '';
      pcl.disabled = !editable;
    }
    drawEaseGraph();
  }
  function setMotionEaseControls(ease) {
    const c = easeToControl(ease);
    const sel = el('meEase');
    if (sel) sel.value = c.sel;
    const vals = { meEaseX1: c.x1, meEaseY1: c.y1, meEaseX2: c.x2, meEaseY2: c.y2 };
    Object.keys(vals).forEach(function (id) {
      const inp = el(id);
      if (inp && document.activeElement !== inp) inp.value = String(+vals[id].toFixed(4));
    });
    drawEaseGraph();
  }
  let _easeDrag = null;
  let _copiedEase = null;
  let _copiedPropCurve = null;
  let _copiedKey = null;
  let _copiedKeyRange = null;
  function easeGraphGeom() {
    const cv = el('meEaseGraph'); if (!cv) return null;
    const w = cv.width || 120, h = cv.height || 120;
    const pad = 14;
    const x0 = pad, x1 = w - pad, y0 = pad, y1 = h - pad;
    // map y in [-0.5, 1.5] to plot (allows overshoot)
    const ymin = -0.5, ymax = 1.5;
    return { cv, w, h, x0, x1, y0, y1, ymin, ymax };
  }
  function easeToCanvas(g, x, y) {
    const px = g.x0 + Math.max(0, Math.min(1, x)) * (g.x1 - g.x0);
    const py = g.y1 - ((y - g.ymin) / (g.ymax - g.ymin)) * (g.y1 - g.y0);
    return { x: px, y: py };
  }
  function canvasToEase(g, px, py) {
    const x = Math.max(0, Math.min(1, (px - g.x0) / Math.max(1, g.x1 - g.x0)));
    const y = g.ymin + (1 - ((py - g.y0) / Math.max(1, g.y1 - g.y0))) * (g.ymax - g.ymin);
    return { x: x, y: Math.max(-2, Math.min(2, y)) };
  }
  function drawEaseGraph() {
    const g = easeGraphGeom(); if (!g) return;
    const cv = g.cv; const ctx = cv.getContext('2d'); if (!ctx) return;
    const sel = el('meEase');
    const custom = !!(sel && sel.value === 'custom');
    const c = selectedMotionEase();
    let x1 = 0.42, y1 = 0, x2 = 0.58, y2 = 1;
    if (c && typeof c === 'object' && c.type === 'cubic-bezier') { x1 = +c.x1; y1 = +c.y1; x2 = +c.x2; y2 = +c.y2; }
    else {
      // show preset curve approximation as handles
      const preset = easeToControl(sel ? sel.value : 'linear');
      if (preset.sel === 'easeinout') { x1 = 0.42; y1 = 0; x2 = 0.58; y2 = 1; }
      else if (preset.sel === 'easeout') { x1 = 0; y1 = 0; x2 = 0.58; y2 = 1; }
      else if (preset.sel === 'easein') { x1 = 0.42; y1 = 0; x2 = 1; y2 = 1; }
      else if (preset.sel === 'hold') { x1 = 0; y1 = 0; x2 = 0; y2 = 0; }
      else { x1 = 0; y1 = 0; x2 = 1; y2 = 1; }
    }
    ctx.clearRect(0, 0, g.w, g.h);
    ctx.fillStyle = '#11161c'; ctx.fillRect(0, 0, g.w, g.h);
    // grid 0..1 box
    const p00 = easeToCanvas(g, 0, 0), p11 = easeToCanvas(g, 1, 1), p10 = easeToCanvas(g, 1, 0), p01 = easeToCanvas(g, 0, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
    ctx.strokeRect(p00.x, p11.y, p10.x - p00.x, p00.y - p11.y);
    // diagonal
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(p00.x, p00.y); ctx.lineTo(p11.x, p11.y); ctx.stroke();
    // handles
    const p1 = easeToCanvas(g, x1, y1), p2 = easeToCanvas(g, x2, y2);
    ctx.strokeStyle = custom ? '#ffb36b' : 'rgba(255,179,107,0.45)';
    ctx.beginPath(); ctx.moveTo(p00.x, p00.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p11.x, p11.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    // curve
    ctx.strokeStyle = custom ? '#7df9ff' : 'rgba(125,249,255,0.55)';
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p00.x, p00.y); ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p11.x, p11.y); ctx.stroke();
    // points
    function dot(pt, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.stroke(); }
    dot(p00, '#9aa6b2'); dot(p11, '#9aa6b2');
    dot(p1, custom ? '#ffb36b' : '#9a7a58');
    dot(p2, custom ? '#ffb36b' : '#9a7a58');
    ctx.fillStyle = 'rgba(220,228,236,0.75)'; ctx.font = '9px sans-serif';
    ctx.fillText('P1', Math.min(g.w - 16, p1.x + 5), Math.max(10, p1.y - 5));
    ctx.fillText('P2', Math.min(g.w - 16, p2.x + 5), Math.max(10, p2.y - 5));
    ctx.fillStyle = 'rgba(220,228,236,0.55)';
    ctx.fillText((+x1).toFixed(2)+','+(+y1).toFixed(2), 4, 10);
    ctx.fillText((+x2).toFixed(2)+','+(+y2).toFixed(2), 4, g.h - 4);
    if (!custom) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillText('drag → custom', 44, g.h - 6); }
  }
  function onEaseGraphPointerDown(ev) {
    const g = easeGraphGeom(); if (!g) return;
    if (!motionEditorEditable()) return;
    if (ev.button != null && ev.button !== 0) return;
    const rect = g.cv.getBoundingClientRect();
    const pos = { x: (ev.clientX - rect.left) * (g.w / Math.max(1, rect.width)), y: (ev.clientY - rect.top) * (g.h / Math.max(1, rect.height)) };
    const sel = el('meEase');
    // read current control points
    let c = selectedMotionEase();
    let x1 = 0.42, y1 = 0, x2 = 0.58, y2 = 1;
    if (c && typeof c === 'object' && c.type === 'cubic-bezier') { x1 = +c.x1; y1 = +c.y1; x2 = +c.x2; y2 = +c.y2; }
    else {
      const preset = easeToControl(sel ? sel.value : 'linear');
      if (preset.sel === 'easeout') { x1 = 0; y1 = 0; x2 = 0.58; y2 = 1; }
      else if (preset.sel === 'easein') { x1 = 0.42; y1 = 0; x2 = 1; y2 = 1; }
      else if (preset.sel === 'hold') { x1 = 0; y1 = 0; x2 = 0; y2 = 0; }
      else if (preset.sel === 'linear') { x1 = 0; y1 = 0; x2 = 1; y2 = 1; }
      else { x1 = 0.42; y1 = 0; x2 = 0.58; y2 = 1; }
    }
    const p1 = easeToCanvas(g, x1, y1), p2 = easeToCanvas(g, x2, y2);
    const d1 = Math.hypot(pos.x - p1.x, pos.y - p1.y);
    const d2 = Math.hypot(pos.x - p2.x, pos.y - p2.y);
    const which = (d1 <= d2 && d1 < 14) ? 'p1' : (d2 < 14 ? 'p2' : (pos.x < g.w / 2 ? 'p1' : 'p2'));
    // switch to custom on interaction
    if (sel && sel.value !== 'custom') { sel.value = 'custom'; syncMotionEaseUI(); }
    // set initial point values into inputs if they were preset
    const setInp = (id, v) => { const inp = el(id); if (inp) inp.value = String(+v.toFixed(4)); };
    setInp('meEaseX1', x1); setInp('meEaseY1', y1); setInp('meEaseX2', x2); setInp('meEaseY2', y2);
    _easeDrag = { pointerId: ev.pointerId, which: which };
    onEaseGraphPointerMove(ev);
    try { g.cv.setPointerCapture(ev.pointerId); } catch (e) {}
    if (ev.preventDefault) ev.preventDefault();
  }
  function onEaseGraphPointerMove(ev) {
    if (!_easeDrag || ev.pointerId !== _easeDrag.pointerId) return;
    const g = easeGraphGeom(); if (!g) return;
    const rect = g.cv.getBoundingClientRect();
    const pos = { x: (ev.clientX - rect.left) * (g.w / Math.max(1, rect.width)), y: (ev.clientY - rect.top) * (g.h / Math.max(1, rect.height)) };
    const ept = canvasToEase(g, pos.x, pos.y);
    if (_easeDrag.which === 'p1') {
      const inpX = el('meEaseX1'), inpY = el('meEaseY1');
      if (inpX) inpX.value = String(+ept.x.toFixed(4));
      if (inpY) inpY.value = String(+ept.y.toFixed(4));
    } else {
      const inpX = el('meEaseX2'), inpY = el('meEaseY2');
      if (inpX) inpX.value = String(+ept.x.toFixed(4));
      if (inpY) inpY.value = String(+ept.y.toFixed(4));
    }
    drawEaseGraph();
    applyMotionEaseFromControls();
    if (ev.preventDefault) ev.preventDefault();
  }
  function onEaseGraphPointerUp(ev) {
    if (!_easeDrag || ev.pointerId !== _easeDrag.pointerId) return;
    _easeDrag = null;
  }
  function applyMotionKeyValueRaw(f, prop, rawValue) {
    if (window.__procBlock && window.__procBlock()) return null;
    const s = timelineScene();
    if (!s) return null;
    const existing = window.AvaTimeline.layerKeyAt(s, cur.l, f);
    const matrix = currentLayerMatrix(cur.l, f);
    const props = window.AvaTimeline.fullPropsFromMatrix(matrix);
    const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
    const samp = tr ? window.AvaTimeline.sampleLayerTrack(tr, f) : null;
    let op = 1;
    if (samp && samp.props && samp.props.opacity != null && Number.isFinite(+samp.props.opacity)) op = +samp.props.opacity;
    else if (existing && existing.props && existing.props.opacity != null && Number.isFinite(+existing.props.opacity)) op = +existing.props.opacity;
    let val = +rawValue;
    if (!Number.isFinite(val)) return null;
    if (prop === 'opacity') { val = Math.max(0, Math.min(1, val)); op = val; }
    else props[prop] = val;
    const ease = existing ? existing.ease : selectedMotionEase();
    const is3dProp = window.AvaTimeline.LAYER3D_KEYS.indexOf(prop) >= 0;
    if (is3dProp) {
      // 3D props live beside transform props on the key; the 2D matrix is unchanged.
      const merged = Object.assign({}, (existing && existing.props) || {}, props, { opacity: op });
      for (let ki = 0; ki < window.AvaTimeline.LAYER3D_KEYS.length; ki++) {
        const k3 = window.AvaTimeline.LAYER3D_KEYS[ki];
        if (k3 === prop) continue;
        if (merged[k3] == null || !Number.isFinite(+merged[k3])) merged[k3] = meValueAtFrame(tr, k3, f);
      }
      merged[prop] = val;
      const key3d = window.AvaTimeline.setLayerKey(s, cur.l, f, merged, ease);
      const q = frames[f] && frames[f].c && frames[f].c[cur.l];
      if (q) { const m = window.AvaTimeline.propsToMatrix(merged); if (typeof setM === 'function') setM(q, m); else q._t = m; }
      return key3d;
    }
    const key = window.__setLayerMatrixKey(f, cur.l, window.AvaTimeline.propsToMatrix(props), ease);
    if (key) key.props.opacity = op;
    return key;
  }
  function applyMotionValue() {
    if (!motionActionAllowed()) return;
    const prop = motionSelectedProp();
    const inp = el('meVal');
    let disp = Number(inp && inp.value);
    if (!Number.isFinite(disp)) { notify('Enter a numeric value'); return; }
    if (prop === 'opacity') disp = Math.max(0, Math.min(1, disp));
    const raw = meDispToRaw(prop, disp);
    const f = cur.f;
    const s = timelineScene();
    const existing = s ? window.AvaTimeline.layerKeyAt(s, cur.l, f) : null;
    const r = runTimelineEdit(existing ? 'Update motion key' : 'Add motion key', function () {
      return applyMotionKeyValueRaw(f, prop, raw);
    });
    if (r.changed) {
      notify((existing ? 'Key updated' : 'Key added') + ' at frame ' + (f + 1) + ' (' + meMeta(prop).label + ')');
      sync();
    } else {
      notify('Key already up to date');
      refreshMotionEditor();
    }
  }
  function applyMotionEaseFromControls() {
    if (!motionActionAllowed()) return;
    const s = timelineScene();
    const f = cur.f;
    const existing = s ? window.AvaTimeline.layerKeyAt(s, cur.l, f) : null;
    if (!existing) {
      notify('No key at frame ' + (f + 1) + ' \u2014 ease will be used when you add a key');
      return;
    }
    const ease = selectedMotionEase();
    const r = runTimelineEdit('Set motion key ease', function () {
      return window.AvaTimeline.setLayerEase(s, cur.l, f, ease);
    });
    if (r.changed) {
      notify('Ease set at frame ' + (f + 1) + ': ' + easeLabel(ease));
      sync();
    }
  }
  function jumpMotionKey(dir) {
    if (typeof cur === 'undefined' || !cur) return;
    const s = visibleTimelineScene();
    const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
    const keys = meTrackKeys(tr).map(function (k) { return +k.f; });
    if (!keys.length) { notify('No transform keyframes on active layer'); return; }
    let target = null;
    if (dir < 0) {
      for (let i = keys.length - 1; i >= 0; i--) if (keys[i] < cur.f) { target = keys[i]; break; }
      if (target == null) target = keys[keys.length - 1];
    } else {
      for (let i = 0; i < keys.length; i++) if (keys[i] > cur.f) { target = keys[i]; break; }
      if (target == null) target = keys[0];
    }
    if (target != null) timelineGoFrame(target + 1);
  }
  function updateMotionEditor() {
    if (!motionEditorOpen()) return;
    const prop = motionSelectedProp();
    const meta = meMeta(prop);
    const s = visibleTimelineScene();
    const rig = timelineRig();
    const nested = isNestedEdit();
    const editable = motionEditorEditable();
    const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
    const keys = meTrackKeys(tr);
    const atKey = meKeyAt(tr, cur.f);
    const propSel = el('meProp');
    if (propSel) propSel.disabled = !editable;
    const keySel = el('meKey');
    if (keySel) {
      const sig = prop + '|' + keys.map(function (k) {
        return (+k.f) + '=' + meValueAtFrame(tr, prop, +k.f);
      }).join(',');
      if (keySel.dataset.sig !== sig) {
        while (keySel.firstChild) keySel.removeChild(keySel.firstChild);
        const o0 = document.createElement('option');
        o0.value = '';
        o0.textContent = keys.length ? '\u2014 pick key \u2014' : '\u2014 no keys \u2014';
        keySel.appendChild(o0);
        for (let i = 0; i < keys.length; i++) {
          const o = document.createElement('option');
          const kf = +keys[i].f;
          const raw = meValueAtFrame(tr, prop, kf);
          o.value = String(kf);
          o.textContent = 'F' + (kf + 1) + ' \u00b7 ' + meFmt(prop, meRawToDisp(prop, raw), true);
          keySel.appendChild(o);
        }
        keySel.dataset.sig = sig;
      }
      const want = atKey ? String(+atKey.f) : '';
      if (document.activeElement !== keySel) keySel.value = want;
      else if (keySel.value !== want) keySel.value = want;
      keySel.disabled = !editable || !keys.length;
    }
    const valInp = el('meVal');
    if (valInp) {
      const raw = meValueAtFrame(tr, prop, cur.f);
      const disp = meRawToDisp(prop, raw);
      valInp.disabled = !editable;
      valInp.step = String(meta.step);
      if (meta.min != null) valInp.min = String(meta.min); else valInp.removeAttribute('min');
      if (meta.max != null) valInp.max = String(meta.max); else valInp.removeAttribute('max');
      if (document.activeElement !== valInp) valInp.value = meInputValue(prop, disp);
      valInp.title = 'Timeline ' + meta.label + ' at frame ' + (cur.f + 1) + (meta.min != null ? ' (0-1)' : '') + ' \u2014 press Enter or Set value to add/update a key';
    }
    const applyBtn = el('meApply');
    if (applyBtn) {
      applyBtn.disabled = !editable;
      applyBtn.textContent = atKey ? 'Update key' : 'Add key';
      applyBtn.title = 'Set the ' + meta.label + ' value at frame ' + (cur.f + 1) + ' as a timeline key';
    }
    const delBtn = el('meDel');
    if (delBtn) {
      delBtn.disabled = !editable || !atKey;
      delBtn.title = atKey ? 'Delete the key at frame ' + (cur.f + 1) : 'No key at the current frame to delete';
    }
    const resetBtn = el('meReset');
    if (resetBtn) resetBtn.disabled = !editable;
    const prevBtn = el('mePrev'), nextBtn = el('meNext');
    if (prevBtn) prevBtn.disabled = !editable || !keys.length;
    if (nextBtn) nextBtn.disabled = !editable || !keys.length;
    if (atKey) setMotionEaseControls(easeForKey(tr, atKey));
    const keyModeSel = el('meKeyMode');
    if (keyModeSel) {
      const wantMode = (atKey && (atKey.mode === 'hold' || atKey.mode === 'linear')) ? atKey.mode : 'auto';
      if (document.activeElement !== keyModeSel) keyModeSel.value = wantMode;
      keyModeSel.disabled = !editable || !atKey;
      keyModeSel.title = atKey ? 'Interpolation mode for the key at frame ' + (cur.f + 1) : 'No key at current frame';
    }
    const graphModeSel = el('meGraphMode');
    if (graphModeSel) graphModeSel.disabled = nested || !!rig;
    syncMotionEaseUI(editable);
    const info = el('meInfo');
    if (info) {
      if (nested) info.textContent = 'Nested edit \u2014 save/close nested timeline to edit scene timeline';
      else if (rig) info.textContent = 'Rig layer \u2014 use pose keyframes';
      else if (!keys.length) info.textContent = 'No keys \u2014 edit Value and click Add key';
      else {
        const curRaw = meValueAtFrame(tr, prop, cur.f);
        const curTxt = 'F' + (cur.f + 1) + '=' + meFmt(prop, meRawToDisp(prop, curRaw), true);
        const shown = keys.slice(0, 8).map(function (k) {
          const kf = +k.f;
          return 'F' + (kf + 1) + '=' + meFmt(prop, meRawToDisp(prop, meValueAtFrame(tr, prop, kf)), true);
        }).join(' \u00b7 ');
        const seg = meCurrentSegment();
        const hasPropEase = !!(seg && seg.a && seg.a.propEase && typeof seg.a.propEase==='object' && seg.a.propEase[prop]!=null);
        info.textContent = curTxt + ' \u00b7 ' + keys.length + (keys.length > 1 ? ' keys \u00b7 ' : ' key \u00b7 ') + shown + (keys.length > 8 ? ' \u00b7 \u2026' : '') + (hasPropEase ? ' \u00b7 prop-curve:'+prop : ' \u00b7 shared ease');
      }
    }
  }
  function drawMotionGraph() {
    const cv = el('meGraph');
    if (!cv) return;
    if (!motionEditorOpen()) { _meGeom = null; return; }
    const rect = cv.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) { _meGeom = null; return; }
    const w = Math.round(rect.width), h = Math.round(rect.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.max(1, Math.round(w * dpr)), bh = Math.max(1, Math.round(h * dpr));
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const prop = motionSelectedProp();
    const s = visibleTimelineScene();
    const rig = timelineRig();
    const nested = isNestedEdit();
    const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
    const keys = meTrackKeys(tr);
    if (nested || rig || !tr || !keys.length) {
      _meGeom = null;
      ctx.fillStyle = 'rgba(210,220,235,.72)';
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const msg = nested ? 'Motion editor unavailable in nested edit'
        : rig ? 'Rig layers use pose keyframes \u2014 no transform timeline graph'
        : 'No timeline keys on this layer \u2014 edit Value and click Add key';
      ctx.fillText(msg, w / 2, h / 2);
      return;
    }
    const n = Math.max(1, frames.length);
    const speedMode = meGraphMode() === 'speed';
    const maxT = Math.max(0, n - 1);
    const padL = 52, padR = 14, padT = 12, padB = 20;
    const x0 = padL, x1 = Math.max(padL + 10, w - padR);
    const y0 = padT, y1 = Math.max(padT + 10, h - padB);
    const keyPts = keys.map(function (k) {
      const kf = +k.f;
      const raw = meValueAtFrame(tr, prop, kf);
      return { f: kf, raw: raw, val: speedMode ? meGraphSpeedAt(tr, prop, kf, maxT) : meRawToDisp(prop, raw) };
    });
    const curve = [];
    const samples = Math.max(1, Math.min(400, Math.round((x1 - x0) / 3)));
    for (let i = 0; i <= samples; i++) {
      const t = n <= 1 ? 0 : (i / samples) * (n - 1);
      const raw = meGraphRawAt(tr, prop, t);
      curve.push({ t: t, v: raw == null ? null : (speedMode ? meGraphSpeedAt(tr, prop, t, maxT) : meRawToDisp(prop, raw)) });
    }
    let min = Infinity, max = -Infinity;
    keyPts.forEach(function (p) { if (Number.isFinite(p.val)) { if (p.val < min) min = p.val; if (p.val > max) max = p.val; } });
    curve.forEach(function (p) { if (p.v != null && Number.isFinite(p.v)) { if (p.v < min) min = p.v; if (p.v > max) max = p.v; } });
    if (!Number.isFinite(min) || !Number.isFinite(max)) { min = 0; max = 1; }
    const fixedDrag = _meDrag && _meDrag.prop === prop && Number.isFinite(_meDrag.min) && Number.isFinite(_meDrag.max);
    if (fixedDrag) {
      min = _meDrag.min; max = _meDrag.max;
    } else if (prop === 'opacity' && !speedMode) {
      let span = max - min;
      if (span < 0.02) { min = 0; max = 1; }
      else { min = Math.max(0, min - span * 0.12); max = Math.min(1, max + span * 0.12); }
      if (max - min < 1e-6) { min = 0; max = 1; }
    } else {
      let span = max - min;
      if (span < 1e-6) {
        const pad = Math.max(Math.abs(max) * 0.15, 1);
        min -= pad; max += pad;
      } else {
        min -= span * 0.12; max += span * 0.12;
      }
    }
    const spanY = (max - min) || 1;
    const frameToX = function (f) {
      return n <= 1 ? (x0 + x1) / 2 : x0 + (Math.max(0, Math.min(n - 1, +f)) / (n - 1)) * (x1 - x0);
    };
    const valToY = function (v) { return y1 - ((+v - min) / spanY) * (y1 - y0); };
    ctx.fillStyle = 'rgba(255,255,255,.025)';
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.lineWidth = 1;
    const gridVals = [min, (min + max) / 2, max];
    ctx.font = '10px "Cascadia Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    for (let gi = 0; gi < gridVals.length; gi++) {
      const gy = Math.round(valToY(gridVals[gi])) + 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,.09)';
      ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x1, gy); ctx.stroke();
      ctx.fillStyle = 'rgba(200,212,228,.72)';
      ctx.textAlign = 'right';
      ctx.fillText(meFmt(prop, gridVals[gi], true), x0 - 6, gy);
    }
    const maxTicks = Math.max(2, Math.floor((x1 - x0) / 58));
    const tickStep = Math.max(1, Math.ceil((n - 1) / maxTicks));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let f = 0; f < n; f += tickStep) {
      const gx = Math.round(frameToX(f)) + 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,.055)';
      ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx, y1); ctx.stroke();
      ctx.fillStyle = 'rgba(185,198,214,.72)';
      ctx.textAlign = f === 0 ? 'left' : 'center';
      ctx.fillText('F' + (f + 1), gx, y1 + 5);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    // Multi-prop overlay (normalized per property) when enabled
    const showAll = !speedMode && !!(el('meAllProps') && el('meAllProps').checked);
    if(showAll){
      const colors = {x:'#7dd3fc', y:'#86efac', rot:'#fda4af', scaleX:'#fcd34d', scaleY:'#fb923c', opacity:'#c4b5fd'};
      ME_PROPS.forEach(mp=>{
        if(mp.k===prop) return;
        const vals=[];
        for(let f=0; f<n; f++) vals.push(meRawToDisp(mp.k, meValueAtFrame(tr, mp.k, f)));
        let mn=Math.min.apply(null, vals), mx=Math.max.apply(null, vals);
        let sp=mx-mn; if(sp<1e-6){ const pad=Math.max(Math.abs(mx)*0.15, mp.k==='opacity'?0.1:1); mn-=pad; mx+=pad; sp=mx-mn||1; }
        mn-=sp*0.12; mx+=sp*0.12; sp=mx-mn||1;
        ctx.save(); ctx.strokeStyle=(colors[mp.k]||'#9fb3c8'); ctx.globalAlpha=0.28; ctx.lineWidth=1; ctx.setLineDash([4,3]); ctx.beginPath();
        let pen=false; for(let i=0;i<vals.length;i++){ const x=frameToX(i); const y=y1-((vals[i]-mn)/sp)*(y1-y0); if(!pen){ctx.moveTo(x,y); pen=true;} else ctx.lineTo(x,y); }
        ctx.stroke(); ctx.setLineDash([]);
        const ly=y1-((vals[vals.length-1]-mn)/sp)*(y1-y0); ctx.globalAlpha=0.75; ctx.fillStyle=(colors[mp.k]||'#9fb3c8'); ctx.font='9px "Cascadia Mono", ui-monospace, monospace'; ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.fillText(mp.k, x1+2, Math.max(y0+6, Math.min(y1-6, ly)));
        ctx.restore();
      });
      ctx.save(); ctx.font='9px "Cascadia Mono", ui-monospace, monospace'; ctx.textBaseline='top'; let lx=x0+4, ly=y0+4;
      ME_PROPS.forEach(mp=>{ const c=colors[mp.k]||'#9fb3c8'; ctx.fillStyle=c; ctx.globalAlpha=(mp.k===prop?1:0.7); ctx.fillText(mp.k+(mp.k===prop?'*':''), lx, ly); lx += ctx.measureText(mp.k+'*  ').width + 8; });
      ctx.restore();
    }
    const buildCurvePath = function () {
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i < curve.length; i++) {
        const c = curve[i];
        if (c.v == null || !Number.isFinite(c.v)) { pen = false; continue; }
        const cx = frameToX(c.t), cy = valToY(c.v);
        if (!pen) { ctx.moveTo(cx, cy); pen = true; } else ctx.lineTo(cx, cy);
      }
    };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    buildCurvePath(); ctx.strokeStyle = 'rgba(77,163,255,.16)'; ctx.lineWidth = 5; ctx.stroke();
    buildCurvePath(); ctx.strokeStyle = '#5db2ff'; ctx.lineWidth = 2; ctx.stroke();
    const px = Math.round(frameToX(cur.f)) + 0.5;
    ctx.strokeStyle = 'rgba(255,122,106,.75)'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y1); ctx.stroke();
    ctx.setLineDash([]);
    const pts = [];
    for (let ki = 0; ki < keyPts.length; ki++) {
      const p = keyPts[ki];
      const kx = frameToX(p.f), ky = valToY(p.val);
      pts.push({ f: p.f, x: kx, y: ky, val: p.val, raw: p.raw });
      const active = Math.abs(p.f - cur.f) < 0.5;
      const selected = _meSel && _meSel.has(p.f);
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(Math.PI / 4);
      const r = active ? 5 : (selected ? 4.5 : 4);
      ctx.fillStyle = active ? '#ffb300' : (selected ? '#8bffb0' : '#8fc7ff');
      ctx.strokeStyle = active ? '#ffe2a0' : (selected ? '#d7ffe6' : '#dcecff');
      ctx.lineWidth = 1;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();
      if (active || selected || keyPts.length <= 10) {
        ctx.fillStyle = active ? '#ffd77a' : (selected ? '#bfffd4' : 'rgba(215,228,245,.82)');
        ctx.font = ((active||selected) ? '600 ' : '') + '10px "Cascadia Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        let ly = ky - 9;
        if (ly < y0 + 12) ly = ky + 20;
        ctx.fillText('F' + (p.f + 1) + ' ' + meFmt(prop, p.val, true), kx, ly);
      }
    }
    // Bezier tangent handles for current segment (scoped: edits segment cubic-bezier ease)
    const g = { w:w, h:h, x0:x0, x1:x1, y0:y0, y1:y1, min:min, max:max, n:n };
    const segCur = meCurrentSegment();
    const ch = speedMode ? null : meCurveHandles(g, prop, segCur);
    if (ch) {
      ctx.save();
      ctx.strokeStyle='rgba(255,210,120,.72)'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(ch.x0,ch.y0); ctx.lineTo(ch.p1.x,ch.p1.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ch.x1,ch.y1); ctx.lineTo(ch.p2.x,ch.p2.y); ctx.stroke();
      const drawH=(p,fill)=>{ ctx.fillStyle=fill; ctx.strokeStyle='#fff3c4'; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(p.x,p.y,4.5,0,Math.PI*2); ctx.fill(); ctx.stroke(); };
      drawH(ch.p1,'#ffb454');
      drawH(ch.p2,'#ffd37a');
      ctx.fillStyle='rgba(255,226,160,.92)'; ctx.font='10px "Cascadia Mono", ui-monospace, monospace'; ctx.textAlign='left'; ctx.textBaseline='top';
      ctx.fillText('segment bezier (ease)', Math.min(w-150, Math.max(x0+4, (ch.p1.x+ch.p2.x)/2 - 40)), y0+4);
      ctx.restore();
    }
    // Span boundary/body handles (graph-side span editing)
    try{
      const sS = timelineScene(); const trS = sS ? window.AvaTimeline.getLayerTrack(sS, cur.l) : null;
      const spansS = (trS && Array.isArray(trS.spans)) ? trS.spans : [];
      spansS.forEach(sp=>{
        if(!sp) return;
        const aF=+sp.from||0, bF=+sp.to||0;
        const xA = x0 + ((aF - 0) / Math.max(1,n-1)) * (x1-x0);
        const xB = x0 + ((bF - 0) / Math.max(1,n-1)) * (x1-x0);
        const left=Math.min(xA,xB), right=Math.max(xA,xB);
        ctx.save();
        ctx.fillStyle='rgba(255,180,120,.08)'; ctx.fillRect(left,y0,Math.max(1,right-left),y1-y0);
        ctx.strokeStyle='rgba(255,180,120,.22)'; ctx.strokeRect(left+0.5,y0+0.5,Math.max(1,right-left)-1,y1-y0-1);
        [ {x:xA}, {x:xB} ].forEach(ep=>{
          ctx.strokeStyle='rgba(255,180,120,.55)'; ctx.setLineDash([3,3]); ctx.beginPath(); ctx.moveTo(ep.x,y0); ctx.lineTo(ep.x,y1); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle='rgba(255,180,120,.9)'; ctx.fillRect(ep.x-3,y0+2,6,6);
        });
        ctx.restore();
      });
      // span-create preview
      if(_meDrag && _meDrag.mode==='spanCreate'){
        const aF=Math.min(+_meDrag.startFrame||0,+_meDrag.curFrame||0), bF=Math.max(+_meDrag.startFrame||0,+_meDrag.curFrame||0);
        const xA=x0+((aF-0)/Math.max(1,n-1))*(x1-x0), xB=x0+((bF-0)/Math.max(1,n-1))*(x1-x0);
        ctx.save(); ctx.fillStyle='rgba(120,220,255,.10)'; ctx.strokeStyle='rgba(120,220,255,.75)'; ctx.setLineDash([4,3]);
        ctx.fillRect(Math.min(xA,xB),y0,Math.max(2,Math.abs(xB-xA)),y1-y0); ctx.strokeRect(Math.min(xA,xB)+0.5,y0+0.5,Math.max(2,Math.abs(xB-xA)),y1-y0);
        ctx.setLineDash([]); ctx.fillStyle='rgba(180,240,255,.95)'; ctx.font='10px "Cascadia Mono", ui-monospace, monospace'; ctx.textAlign='left'; ctx.textBaseline='top';
        ctx.fillText('new span '+(aF+1)+'-'+(bF+1), Math.min(xA,xB)+4, y0+4);
        ctx.restore();
      }
      // selected-key box-transform handles (visual)
      const selPts = (pts||[]).filter(p=>_meSel && _meSel.has(p.f));
      if(!speedMode && selPts.length>1){
        let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
        selPts.forEach(p=>{ if(p.x<minX)minX=p.x; if(p.x>maxX)maxX=p.x; if(p.y<minY)minY=p.y; if(p.y>maxY)maxY=p.y; });
        ctx.save(); ctx.strokeStyle='rgba(140,255,190,.7)'; ctx.setLineDash([2,2]); ctx.strokeRect(minX-6,minY-6,(maxX-minX)+12,(maxY-minY)+12); ctx.setLineDash([]);
        ctx.fillStyle='rgba(140,255,190,.95)';
        [[minX-6,minY-6],[maxX+6,minY-6],[minX-6,maxY+6],[maxX+6,maxY+6]].forEach(pt=>{ ctx.fillRect(pt[0]-3,pt[1]-3,6,6); });
        ctx.restore();
      }
    }catch(_){ }
    if (_meBox) {
      const bx0=Math.min(_meBox.x0,_meBox.x1), bx1=Math.max(_meBox.x0,_meBox.x1), by0=Math.min(_meBox.y0,_meBox.y1), by1=Math.max(_meBox.y0,_meBox.y1);
      ctx.save(); ctx.strokeStyle='rgba(125,249,255,.9)'; ctx.fillStyle='rgba(125,249,255,.12)'; ctx.lineWidth=1;
      ctx.fillRect(bx0,by0,bx1-bx0,by1-by0); ctx.strokeRect(bx0+0.5,by0+0.5,bx1-bx0,by1-by0); ctx.restore();
    }
    ctx.restore();
    if (speedMode) {
      ctx.fillStyle = 'rgba(255,210,120,.85)'; ctx.font = '10px "Cascadia Mono", ui-monospace, monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillText('SPEED / frame', x1 - 4, y0 + 4);
    }
    _meGeom = { w: w, h: h, x0: x0, x1: x1, y0: y0, y1: y1, prop: prop, min: min, max: max, n: n, points: pts, mode: speedMode ? 'speed' : 'value' };
  }
  function refreshMotionEditor() {
    if (!motionEditorOpen()) return;
    updateMotionEditor();
    drawMotionGraph();
  }
  function updateMotionDuringPlayback() {
    if (!motionEditorOpen()) return;
    drawMotionGraph();
    const s = visibleTimelineScene();
    const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
    const prop = motionSelectedProp();
    const inp = el('meVal');
    if (inp && document.activeElement !== inp) {
      inp.value = meInputValue(prop, meRawToDisp(prop, meValueAtFrame(tr, prop, cur.f)));
    }
    const keySel = el('meKey');
    if (keySel && document.activeElement !== keySel) {
      const atKey = meKeyAt(tr, cur.f);
      keySel.value = atKey ? String(+atKey.f) : '';
    }
  }
  function setMotionEditorOpen(open) {
    const app = el('app');
    const btn = el('meToggle');
    if (app) app.classList.toggle('me-open', !!open);
    if (btn) {
      btn.classList.toggle('on', !!open);
      btn.setAttribute('aria-pressed', open ? 'true' : 'false');
    }
    if (open) refreshMotionEditor();
    else { _meDrag = null; _meGeom = null; }
  }
  function motionGraphPos(ev) {
    const cv = el('meGraph');
    if (!cv) return null;
    const r = cv.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }
  function motionFrameFromX(g, x) {
    if (!g || g.n <= 1) return 0;
    const t = (x - g.x0) / Math.max(1, g.x1 - g.x0);
    return Math.max(0, Math.min(g.n - 1, Math.round(t * (g.n - 1))));
  }
  function motionGraphValueFromY(g, y) {
    if (!g) return 0;
    const t = (g.y1 - y) / Math.max(1, g.y1 - g.y0);
    return g.min + t * (g.max - g.min);
  }
  let _meCurveDrag = null;
  function meCurrentSegment() {
    const s = timelineScene();
    const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
    if (!tr || !Array.isArray(tr.keyframes)) return null;
    const keys = tr.keyframes.slice().filter(k=>Number.isFinite(+k.f)).sort((a,b)=>+a.f-+b.f);
    if (keys.length < 2) return null;
    let a = null, b = null;
    for (let i=0;i<keys.length-1;i++){ const k0=keys[i], k1=keys[i+1]; if (cur.f >= +k0.f && cur.f <= +k1.f){ a=k0; b=k1; break; } }
    if (!a){ // fallback: segment starting at current key
      const i = keys.findIndex(k=>+k.f===+cur.f);
      if (i>=0 && i<keys.length-1){ a=keys[i]; b=keys[i+1]; }
    }
    if (!a || !b) return null;
    return {a,b,tr};
  }
  function meSegmentEase(seg, prop){
    if(!seg) return 'linear';
    if(seg.a && seg.a.mode==='linear') return 'linear';
    if(seg.a && seg.a.mode==='hold') return 'hold';
    // prefer per-property curve on key when present
    if(prop && seg.a && seg.a.propEase && typeof seg.a.propEase==='object' && seg.a.propEase[prop]!=null) return seg.a.propEase[prop];
    // prefer span starting at a.f
    if(seg.tr && Array.isArray(seg.tr.spans)){
      const sp = seg.tr.spans.find(x=>x && +x.from===+seg.a.f && +x.to===+seg.b.f);
      if(sp && sp.ease!=null) return sp.ease;
    }
    return seg.a.ease != null ? seg.a.ease : 'linear';
  }
  function meCurveHandles(g, prop, seg){
    if(!g || !seg) return null;
    const c = easeToControl(meSegmentEase(seg, prop));
    const f0=+seg.a.f, f1=+seg.b.f; if(!(f1>f0)) return null;
    const v0 = meRawToDisp(prop, meValueAtFrame(seg.tr, prop, f0));
    const v1 = meRawToDisp(prop, meValueAtFrame(seg.tr, prop, f1));
    const x0 = g.x0 + ((f0 - 0) / Math.max(1,g.n-1)) * (g.x1-g.x0);
    const x1p= g.x0 + ((f1 - 0) / Math.max(1,g.n-1)) * (g.x1-g.x0);
    const y0 = g.y1 - ((v0-g.min)/Math.max(1e-9,(g.max-g.min))) * (g.y1-g.y0);
    const y1p= g.y1 - ((v1-g.min)/Math.max(1e-9,(g.max-g.min))) * (g.y1-g.y0);
    const dx = x1p-x0; const dv = v1-v0;
    const p1x = x0 + dx * c.x1;
    const p1v = v0 + dv * c.y1;
    const p2x = x0 + dx * c.x2;
    const p2v = v0 + dv * c.y2;
    const p1y = g.y1 - ((p1v-g.min)/Math.max(1e-9,(g.max-g.min))) * (g.y1-g.y0);
    const p2y = g.y1 - ((p2v-g.min)/Math.max(1e-9,(g.max-g.min))) * (g.y1-g.y0);
    return {seg,c,f0,f1,v0,v1,x0,x1:x1p,y0,y1:y1p,p1:{x:p1x,y:p1y},p2:{x:p2x,y:p2y}};
  }
  function onMotionGraphPointerDown(ev) {
    if (window.__procBlock && window.__procBlock()) return;
    if (!motionEditorOpen() || !_meGeom) return;
    if (ev.button != null && ev.button !== 0) return;
    const pos = motionGraphPos(ev);
    if (!pos) return;
    const g = _meGeom;
    let hit = null, best = 15;
    for (let i = 0; i < g.points.length; i++) {
      const p = g.points[i];
      const dist = Math.hypot(pos.x - p.x, pos.y - p.y);
      if (dist <= best) { best = dist; hit = p; }
    }
    if (hit) {
      if (ev.shiftKey) {
        if (_meSel.has(hit.f)) _meSel.delete(hit.f); else _meSel.add(hit.f);
      } else {
        _meSel = new Set([hit.f]);
      }
      if (cur.f !== hit.f) timelineGoFrame(hit.f + 1);
      if (g.mode === 'speed') { drawMotionGraph(); if (ev.preventDefault) ev.preventDefault(); return; }
      if (!motionEditorEditable()) { drawMotionGraph(); return; }
      const s = timelineScene();
      const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      if (!tr) return;
      const prop = motionSelectedProp();
      const g2 = _meGeom || g;
      const disp = meRawToDisp(prop, meValueAtFrame(tr, prop, hit.f));
      const dragSel = (_meSel && _meSel.has(hit.f) && _meSel.size>1) ? Array.from(_meSel).sort((a,b)=>a-b) : [hit.f];
      const startVals = {};
      dragSel.forEach(function(ff){ startVals[ff] = meRawToDisp(prop, meValueAtFrame(tr, prop, ff)); });
      _meDrag = {
        mode: 'key',
        pointerId: ev.pointerId,
        f: hit.f,
        origF: hit.f,
        prop: prop,
        startX: ev.clientX,
        startY: ev.clientY,
        startPos: pos,
        startDisp: disp,
        lastDisp: disp,
        moved: false,
        movedFrame: false,
        before: captureTimeline(),
        min: g2.min,
        max: g2.max,
        plotH: Math.max(1, g2.y1 - g2.y0),
        sel: dragSel,
        startVals: startVals
      };
      const cv = el('meGraph');
      if (cv && cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    // tangent handle hit (value-curve bezier, per segment) - scoped
    if (motionEditorEditable() && g.mode !== 'speed') {
      const seg = meCurrentSegment();
      const prop = motionSelectedProp();
      const ch = meCurveHandles(g, prop, seg);
      if (ch) {
        const d1 = Math.hypot(pos.x-ch.p1.x, pos.y-ch.p1.y);
        const d2 = Math.hypot(pos.x-ch.p2.x, pos.y-ch.p2.y);
        const which = (d1<=8 && d1<=d2) ? 'p1' : (d2<=8 ? 'p2' : null);
        if (which) {
          _meCurveDrag = { pointerId: ev.pointerId, which, prop, ch, before: captureTimeline(), moved:false };
          const cv = el('meGraph');
          if (cv && cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
          if (ev.preventDefault) ev.preventDefault();
          return;
        }
      }
    }
    // Direct overlay curve picking: click near another property's overlay curve to select it for editing
    if (g.mode !== 'speed' && el('meAllProps') && el('meAllProps').checked) {
      const colorsProps = ME_PROPS.filter(mp=>mp.k!==prop);
      let best=null;
      for (let pi=0; pi<colorsProps.length; pi++){
        const mp=colorsProps[pi];
        const vals=[]; for(let f=0; f<g.n; f++) vals.push(meRawToDisp(mp.k, meValueAtFrame(tr, mp.k, f)));
        let mn=Math.min.apply(null, vals), mx=Math.max.apply(null, vals); let sp=mx-mn; if(sp<1e-6){ const pad=Math.max(Math.abs(mx)*0.15, mp.k==='opacity'?0.1:1); mn-=pad; mx+=pad; sp=mx-mn||1; } mn-=sp*0.12; mx+=sp*0.12; sp=mx-mn||1;
        for(let i=0;i<vals.length;i++){
          const x = g.x0 + ((i - 0) / Math.max(1,g.n-1)) * (g.x1-g.x0);
          const y = g.y1 - ((vals[i]-mn)/sp)*(g.y1-g.y0);
          const d = Math.hypot(pos.x-x,pos.y-y);
          if(d < 8 && (!best || d < best.d)) best={prop:mp.k,d};
        }
      }
      if(best){
        const propSel = el('meProp');
        if(propSel){ propSel.value = best.prop; refreshMotionEditor(); drawMotionGraph(); }
        if (ev.preventDefault) ev.preventDefault();
        return;
      }
    }
    // graph-side span selection/editing: click a segment to select its span in timeline controls
    {
      const fiClick = motionFrameFromX(g, pos.x);
      const s0 = timelineScene();
      const tr0 = s0 ? window.AvaTimeline.getLayerTrack(s0, cur.l) : null;
      const spans = (tr0 && Array.isArray(tr0.spans)) ? tr0.spans : [];
      let spanHit = null;
      for (let i=0;i<spans.length;i++){ const sp=spans[i]; if(!sp) continue; const a=+sp.from, b=+sp.to; if(fiClick>=Math.min(a,b) && fiClick<=Math.max(a,b)){ spanHit=sp; break; } }
      if(spanHit){
        const fromEl=el('tlSpanFrom'), toEl=el('tlSpanTo'), kindEl=el('tlSpanKind');
        if(fromEl) fromEl.value = String((+spanHit.from||0)+1);
        if(toEl) toEl.value = String((+spanHit.to||0)+1);
        if(kindEl && spanHit.kind) kindEl.value = String(spanHit.kind);
        if(spanHit.ease!=null) setMotionEaseControls(spanHit.ease);
        syncMotionEaseUI();
        if (typeof notify==='function') notify('Span selected: '+((+spanHit.from||0)+1)+'-'+((+spanHit.to||0)+1));
      } else {
        // no explicit span: if there is a key-segment, prefill span controls from keys
        const keys = meTrackKeys(tr0);
        for(let i=0;i<keys.length-1;i++){ const a=+keys[i].f, b=+keys[i+1].f; if(fiClick>=a && fiClick<=b){ const fromEl=el('tlSpanFrom'), toEl=el('tlSpanTo'); if(fromEl) fromEl.value=String(a+1); if(toEl) toEl.value=String(b+1); break; } }
      }
      // keep playhead move behavior unless user is box-selecting with shift
      if(!(ev.shiftKey)){
        const fi = fiClick;
        if (fi !== cur.f) timelineGoFrame(fi + 1);
      }
    }
    // Box-transform handles for selected keys (direct handle manipulation)
    if (g.mode !== 'speed') {
      const selPts = (g.points||[]).filter(p=>_meSel && _meSel.has(p.f));
      if(selPts.length>1){
        let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minF=Infinity,maxF=-Infinity,minV=Infinity,maxV=-Infinity;
        selPts.forEach(p=>{ if(p.x<minX)minX=p.x; if(p.x>maxX)maxX=p.x; if(p.y<minY)minY=p.y; if(p.y>maxY)maxY=p.y; if(p.f<minF)minF=p.f; if(p.f>maxF)maxF=p.f; if(p.val<minV)minV=p.val; if(p.val>maxV)maxV=p.val; });
        const pad=6;
        const handles=[
          {id:'tl',x:minX-pad,y:minY-pad,mode:'both',ax:maxF,ay:minV},
          {id:'tr',x:maxX+pad,y:minY-pad,mode:'both',ax:minF,ay:minV},
          {id:'bl',x:minX-pad,y:maxY+pad,mode:'both',ax:maxF,ay:maxV},
          {id:'br',x:maxX+pad,y:maxY+pad,mode:'both',ax:minF,ay:maxV},
          {id:'tm',x:(minX+maxX)/2,y:minY-pad,mode:'value',ax:0,ay:minV},
          {id:'bm',x:(minX+maxX)/2,y:maxY+pad,mode:'value',ax:0,ay:maxV},
          {id:'ml',x:minX-pad,y:(minY+maxY)/2,mode:'time',ax:maxF,ay:0},
          {id:'mr',x:maxX+pad,y:(minY+maxY)/2,mode:'time',ax:minF,ay:0},
        ];
        for(const h of handles){
          if(Math.hypot(pos.x-h.x,pos.y-h.y) <= 7){
            const startVals={}; selPts.forEach(p=>{ startVals[p.f]=p.val; });
            _meDrag={mode:'boxHandle', pointerId:ev.pointerId, handle:h.id, hmode:h.mode, startPos:pos, startX:ev.clientX, startY:ev.clientY, minF,maxF,minV,maxV,anchorF:h.ax,anchorV:h.ay, sel:selPts.map(p=>p.f), startVals, prop, moved:false, before:captureTimeline()};
            const cv = el('meGraph'); if (cv && cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
            if (ev.preventDefault) ev.preventDefault();
            return;
          }
        }
      }
    }
    // graph-side span boundary/body drag (edit span from/to directly)
    {
      const sS = timelineScene();
      const trS = sS ? window.AvaTimeline.getLayerTrack(sS, cur.l) : null;
      const spansS = (trS && Array.isArray(trS.spans)) ? trS.spans : [];
      for(let i=0;i<spansS.length;i++){
        const sp=spansS[i]; if(!sp) continue;
        const aF=+sp.from||0, bF=+sp.to||0;
        const xA = g.x0 + ((aF - 0) / Math.max(1,g.n-1)) * (g.x1-g.x0);
        const xB = g.x0 + ((bF - 0) / Math.max(1,g.n-1)) * (g.x1-g.x0);
        const edge = (Math.abs(pos.x-xA)<=6) ? 'from' : (Math.abs(pos.x-xB)<=6 ? 'to' : null);
        const inBody = pos.x > Math.min(xA,xB)+8 && pos.x < Math.max(xA,xB)-8 && pos.y>=g.y0 && pos.y<=g.y1;
        if((edge || inBody) && motionEditorEditable()){
          const keysInSpan = (trS && Array.isArray(trS.keyframes)) ? trS.keyframes.filter(k=>{ const f=+k.f; return Number.isFinite(f) && f>=Math.min(aF,bF) && f<=Math.max(aF,bF); }).map(k=>({f:+k.f, copy:JSON.parse(JSON.stringify(k))})) : [];
          _meDrag = { mode: edge ? 'spanEdge' : 'spanBody', pointerId:ev.pointerId, spanIndex:i, edge:edge, startFrom:aF, startTo:bF, startFrame:motionFrameFromX(g,pos.x), startX:ev.clientX, startPos:pos, moved:false, before:captureTimeline(), keysInSpan };
          const cv = el('meGraph'); if (cv && cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
          if (ev.preventDefault) ev.preventDefault();
          return;
        }
      }
    }
    // Ctrl-drag on empty area: create/edit span range directly on graph
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey && motionEditorEditable()) {
      const f0 = motionFrameFromX(g, pos.x);
      _meDrag = { mode:'spanCreate', pointerId: ev.pointerId, startFrame:f0, curFrame:f0, startPos:pos, moved:false, before:captureTimeline() };
      const cv = el('meGraph'); if (cv && cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    // box select on empty area (shift adds/toggles, alt also starts box)
    if (ev.shiftKey || ev.altKey) {
      _meBox = { pointerId: ev.pointerId, x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y, additive: !!ev.shiftKey };
      const cv = el('meGraph');
      if (cv && cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
      if (ev.preventDefault) ev.preventDefault();
      drawMotionGraph();
      return;
    }
  }
  function onMotionGraphPointerMove(ev) {
    if (_meBox && ev.pointerId === _meBox.pointerId) {
      const pos = motionGraphPos(ev); if (!pos) return;
      _meBox.x1 = pos.x; _meBox.y1 = pos.y;
      drawMotionGraph();
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && _meDrag.mode==='boxHandle' && ev.pointerId === _meDrag.pointerId) {
      const g = _meGeom; const pos = motionGraphPos(ev); if(!g||!pos) return;
      const d=_meDrag; const s=timelineScene(); const tr=s?window.AvaTimeline.getLayerTrack(s,cur.l):null; if(!tr||!Array.isArray(tr.keyframes)) return;
      const sel = Array.isArray(d.sel)?d.sel.slice().sort((a,b)=>a-b):[];
      if(sel.length<2) return;
      const minF=d.minF, maxF=d.maxF, minV=d.minV, maxV=d.maxV;
      const spanF=Math.max(1,maxF-minF); const spanV=Math.max(1e-6,maxV-minV);
      // compute scale factors from pointer relative to anchor
      const anchorX = g.x0 + (((+d.anchorF||0) - 0) / Math.max(1,g.n-1)) * (g.x1-g.x0);
      const anchorY = g.y1 - (((+d.anchorV)-g.min)/Math.max(1e-9,(g.max-g.min))) * (g.y1-g.y0);
      const startDx = (d.startPos?.x||0) - anchorX;
      const startDy = (d.startPos?.y||0) - anchorY;
      const curDx = pos.x - anchorX;
      const curDy = pos.y - anchorY;
      let sx = (Math.abs(startDx) < 4) ? 1 : (curDx / startDx);
      let sy = (Math.abs(startDy) < 4) ? 1 : (curDy / startDy);
      sx = Math.max(0.1, Math.min(10, sx));
      sy = Math.max(0.1, Math.min(10, sy));
      if(d.hmode==='time') sy = 1;
      if(d.hmode==='value') sx = 1;
      // apply value scaling first (uses original frame ids)
      if(d.hmode!=='time'){
        sel.forEach(ff=>{
          const base = (d.startVals && Number.isFinite(d.startVals[ff])) ? d.startVals[ff] : minV;
          let nv = d.anchorV + (base - d.anchorV) * sy;
          if(d.prop==='opacity') nv = Math.max(0, Math.min(1, nv));
          applyMotionKeyValueRaw(ff, d.prop, meDispToRaw(d.prop, nv));
        });
      }
      // apply time scaling by remapping frames
      if(d.hmode!=='value'){
        const targets = sel.map(f=>{
          const nf = d.anchorF + (f - d.anchorF) * sx;
          return Math.max(0, Math.min((typeof frames!=='undefined'&&frames&&frames.length)?(frames.length-1):9999, Math.round(nf)));
        });
        const uniq = new Set(targets);
        const occupied = new Set(tr.keyframes.map(k=>+k.f));
        sel.forEach(f=>occupied.delete(f));
        let ok = (uniq.size===targets.length);
        if(ok) for(const nf of targets){ if(occupied.has(nf)) { ok=false; break; } }
        if(ok){
          const moving = sel.map((f,i)=>({f, nf:targets[i], key: tr.keyframes.find(k=>+k.f===f)})).filter(x=>x.key);
          moving.sort((a,b)=> (sx>=1 ? b.f-a.f : a.f-b.f));
          const remap = new Map();
          moving.forEach(m=>{ if(m.nf!==m.f && !tr.keyframes.some(k=>+k.f===m.nf)){ remap.set(m.f, m.nf); m.key.f = m.nf; } else { remap.set(m.f, m.f); } });
          try{ if(window.AvaTimeline && typeof window.AvaTimeline.remapLayerSpanEndpoints==='function') window.AvaTimeline.remapLayerSpanEndpoints(s, cur.l, remap); else if(typeof remapLayerSpanEndpoints==='function') remapLayerSpanEndpoints(s, cur.l, remap); }catch(_){ }
          const newVals={};
          Object.keys(d.startVals||{}).forEach(k=>{ const nk = remap.has(+k)?remap.get(+k):+k; newVals[nk]=d.startVals[k]; });
          d.startVals = newVals;
          _meSel = new Set(moving.map(m=>+m.key.f));
          d.sel = moving.map(m=>+m.key.f);
          d.minF = Math.min.apply(null,d.sel); d.maxF = Math.max.apply(null,d.sel);
        }
      }
      d.moved=true;
      commitTimelineScene(); if(typeof sync==='function') sync(); refreshMotionEditor();
      if(ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && _meDrag.mode==='boxHandle' && ev.pointerId === _meDrag.pointerId) {
      const cv = el('meGraph'); if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
      if (_meDrag.moved) { commitTimelineScene(); if (typeof sync === 'function') sync(); refreshMotionEditor(); }
      _meDrag = null;
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && _meDrag.mode==='spanCreate' && ev.pointerId === _meDrag.pointerId) {
      const g = _meGeom; const pos = motionGraphPos(ev); if(!g||!pos) return;
      let nf = motionFrameFromX(g, pos.x);
      // snap to nearby keyframe for polish
      try {
        const sS=timelineScene(); const trS=sS?window.AvaTimeline.getLayerTrack(sS,cur.l):null; const keys=meTrackKeys(trS);
        let best=nf, bd=2;
        keys.forEach(k=>{ const d=Math.abs((+k.f)-nf); if(d<bd){ bd=d; best=+k.f; } });
        nf = best;
      } catch(_){ }
      _meDrag.curFrame = nf;
      _meDrag.moved = Math.abs((_meDrag.curFrame||0)-(_meDrag.startFrame||0)) > 0 || Math.abs(pos.x-(_meDrag.startPos?.x||0))>4;
      drawMotionGraph();
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && _meDrag.mode==='boxHandle' && ev.pointerId === _meDrag.pointerId) {
      const g = _meGeom; const pos = motionGraphPos(ev); if(!g||!pos) return;
      const d=_meDrag; const s=timelineScene(); const tr=s?window.AvaTimeline.getLayerTrack(s,cur.l):null; if(!tr||!Array.isArray(tr.keyframes)) return;
      const sel = Array.isArray(d.sel)?d.sel.slice().sort((a,b)=>a-b):[];
      if(sel.length<2) return;
      const minF=d.minF, maxF=d.maxF, minV=d.minV, maxV=d.maxV;
      const spanF=Math.max(1,maxF-minF); const spanV=Math.max(1e-6,maxV-minV);
      // compute scale factors from pointer relative to anchor
      const anchorX = g.x0 + (((+d.anchorF||0) - 0) / Math.max(1,g.n-1)) * (g.x1-g.x0);
      const anchorY = g.y1 - (((+d.anchorV)-g.min)/Math.max(1e-9,(g.max-g.min))) * (g.y1-g.y0);
      const startDx = (d.startPos?.x||0) - anchorX;
      const startDy = (d.startPos?.y||0) - anchorY;
      const curDx = pos.x - anchorX;
      const curDy = pos.y - anchorY;
      let sx = (Math.abs(startDx) < 4) ? 1 : (curDx / startDx);
      let sy = (Math.abs(startDy) < 4) ? 1 : (curDy / startDy);
      sx = Math.max(0.1, Math.min(10, sx));
      sy = Math.max(0.1, Math.min(10, sy));
      if(d.hmode==='time') sy = 1;
      if(d.hmode==='value') sx = 1;
      // apply value scaling first (uses original frame ids)
      if(d.hmode!=='time'){
        sel.forEach(ff=>{
          const base = (d.startVals && Number.isFinite(d.startVals[ff])) ? d.startVals[ff] : minV;
          let nv = d.anchorV + (base - d.anchorV) * sy;
          if(d.prop==='opacity') nv = Math.max(0, Math.min(1, nv));
          applyMotionKeyValueRaw(ff, d.prop, meDispToRaw(d.prop, nv));
        });
      }
      // apply time scaling by remapping frames
      if(d.hmode!=='value'){
        const targets = sel.map(f=>{
          const nf = d.anchorF + (f - d.anchorF) * sx;
          return Math.max(0, Math.min((typeof frames!=='undefined'&&frames&&frames.length)?(frames.length-1):9999, Math.round(nf)));
        });
        const uniq = new Set(targets);
        const occupied = new Set(tr.keyframes.map(k=>+k.f));
        sel.forEach(f=>occupied.delete(f));
        let ok = (uniq.size===targets.length);
        if(ok) for(const nf of targets){ if(occupied.has(nf)) { ok=false; break; } }
        if(ok){
          const moving = sel.map((f,i)=>({f, nf:targets[i], key: tr.keyframes.find(k=>+k.f===f)})).filter(x=>x.key);
          moving.sort((a,b)=> (sx>=1 ? b.f-a.f : a.f-b.f));
          const remap = new Map();
          moving.forEach(m=>{ if(m.nf!==m.f && !tr.keyframes.some(k=>+k.f===m.nf)){ remap.set(m.f, m.nf); m.key.f = m.nf; } else { remap.set(m.f, m.f); } });
          try{ if(window.AvaTimeline && typeof window.AvaTimeline.remapLayerSpanEndpoints==='function') window.AvaTimeline.remapLayerSpanEndpoints(s, cur.l, remap); else if(typeof remapLayerSpanEndpoints==='function') remapLayerSpanEndpoints(s, cur.l, remap); }catch(_){ }
          const newVals={};
          Object.keys(d.startVals||{}).forEach(k=>{ const nk = remap.has(+k)?remap.get(+k):+k; newVals[nk]=d.startVals[k]; });
          d.startVals = newVals;
          _meSel = new Set(moving.map(m=>+m.key.f));
          d.sel = moving.map(m=>+m.key.f);
          d.minF = Math.min.apply(null,d.sel); d.maxF = Math.max.apply(null,d.sel);
        }
      }
      d.moved=true;
      commitTimelineScene(); if(typeof sync==='function') sync(); refreshMotionEditor();
      if(ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && _meDrag.mode==='boxHandle' && ev.pointerId === _meDrag.pointerId) {
      const cv = el('meGraph'); if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
      if (_meDrag.moved) { commitTimelineScene(); if (typeof sync === 'function') sync(); refreshMotionEditor(); }
      _meDrag = null;
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && _meDrag.mode==='spanCreate' && ev.pointerId === _meDrag.pointerId) {
      const cv = el('meGraph'); if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
      const maxF = (typeof frames!=='undefined'&&frames&&frames.length)?(frames.length-1):9999;
      const a = Math.max(0, Math.min(maxF, Math.min(+_meDrag.startFrame||0, +_meDrag.curFrame||0)));
      const b = Math.max(0, Math.min(maxF, Math.max(+_meDrag.startFrame||0, +_meDrag.curFrame||0)));
      if (b > a && canTimelineEdit()) {
        const kind = (el('tlSpanKind') && el('tlSpanKind').value) || 'motion';
        const ease = selectedMotionEase();
        const sS = timelineScene();
        const m0 = (typeof currentLayerMatrix==='function') ? currentLayerMatrix(cur.l, a) : [1,0,0,1,0,0];
        const m1 = (typeof currentLayerMatrix==='function') ? currentLayerMatrix(cur.l, b) : [1,0,0,1,0,0];
        runTimelineEdit('Create span (graph)', function(){
          if (window.AvaTimeline && typeof window.AvaTimeline.ensureLayerTransformKey==='function') {
            window.AvaTimeline.ensureLayerTransformKey(sS, cur.l, a, m0, ease);
            window.AvaTimeline.ensureLayerTransformKey(sS, cur.l, b, m1, ease);
          }
          if (window.AvaTimeline && typeof window.AvaTimeline.setLayerSpan === 'function') {
            window.AvaTimeline.setLayerSpan(sS, cur.l, a, b, kind, ease);
            return true;
          }
          return false;
        });
        const fromEl=el('tlSpanFrom'), toEl=el('tlSpanTo'); if(fromEl) fromEl.value=String(a+1); if(toEl) toEl.value=String(b+1);
        if(typeof notify==='function') notify('Span created: '+(a+1)+'-'+(b+1)+' ('+kind+', endpoint keys ensured)');
      }
      _meDrag = null;
      drawMotionGraph();
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && (_meDrag.mode==='spanEdge' || _meDrag.mode==='spanBody') && ev.pointerId === _meDrag.pointerId) {
      const g = _meGeom; const pos = motionGraphPos(ev);
      if (!g || !pos) return;
      const s = timelineScene();
      const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      const spans = (tr && Array.isArray(tr.spans)) ? tr.spans : [];
      const sp = spans[_meDrag.spanIndex];
      if (sp) {
        const nf = motionFrameFromX(g, pos.x);
        if(_meDrag.mode==='spanBody'){
          const delta = nf - (+_meDrag.startFrame||0);
          const len = Math.max(1,(+_meDrag.startTo||0)-(+_meDrag.startFrom||0));
          let from = Math.max(0,(+_meDrag.startFrom||0)+delta);
          let to = from + len;
          const maxF = (typeof frames!=='undefined'&&frames&&frames.length)?(frames.length-1):9999;
          if(to>maxF){ to=maxF; from=Math.max(0,to-len); }
          sp.from=from; sp.to=to;
          _meDrag._lastFrom = from; _meDrag._lastTo = to;
        } else {
          if(_meDrag.edge==='from') sp.from = Math.max(0, Math.min((+sp.to||1)-1, nf));
          else sp.to = Math.max((+sp.from||0)+1, nf);
        }
        _meDrag.moved = true;
        commitTimelineScene();
        if (typeof sync === 'function') sync();
        refreshMotionEditor();
      }
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meCurveDrag && ev.pointerId === _meCurveDrag.pointerId) {
      const pos = motionGraphPos(ev); if (!pos) return;
      const g = _meGeom; const cd = _meCurveDrag; const ch = cd.ch;
      if (!g || !ch) return;
      const dx = ch.x1 - ch.x0; const dv = ch.v1 - ch.v0;
      const t = Math.max(0, Math.min(1, (pos.x - ch.x0) / Math.max(1e-9, dx)));
      const vAt = g.min + ((g.y1 - pos.y) / Math.max(1, g.y1-g.y0)) * (g.max-g.min);
      const yNorm = dv === 0 ? 0 : ((vAt - ch.v0) / dv);
      const ctrl = Object.assign({}, ch.c);
      if (cd.which === 'p1') { ctrl.x1 = t; ctrl.y1 = Math.max(-2, Math.min(2, yNorm)); }
      else { ctrl.x2 = t; ctrl.y2 = Math.max(-2, Math.min(2, yNorm)); }
      // keep ordering sane
      if (ctrl.x1 > ctrl.x2) { if (cd.which==='p1') ctrl.x2 = ctrl.x1; else ctrl.x1 = ctrl.x2; }
      const ease = { type:'cubic-bezier', x1:+ctrl.x1.toFixed(4), y1:+ctrl.y1.toFixed(4), x2:+ctrl.x2.toFixed(4), y2:+ctrl.y2.toFixed(4) };
      const s = timelineScene();
      if (s) {
        // apply to span for segment if possible, else key
        if (window.AvaTimeline && typeof window.AvaTimeline.setLayerSpan === 'function') {
          const kind = (function(){ try{ const tr=s.layerTimeline&&s.layerTimeline[String(cur.l)]; const sp=tr&&Array.isArray(tr.spans)?tr.spans.find(x=>x&&+x.from===ch.f0&&+x.to===ch.f1):null; return (sp&&sp.kind)||'motion'; }catch(_){ return 'motion'; } })();
          window.AvaTimeline.setLayerSpan(s, cur.l, ch.f0, ch.f1, kind, ease);
        }
        const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
        const k = tr && Array.isArray(tr.keyframes) ? tr.keyframes.find(x=>+x.f===ch.f0) : null;
        if (k) {
          k.ease = ease;
          if(!k.propEase || typeof k.propEase!=='object') k.propEase = {};
          k.propEase[cd.prop] = ease; // per-property curve (separate from shared key ease)
        }
        commitTimelineScene();
        setMotionEaseControls(ease);
        syncMotionEaseUI();
      }
      cd.moved = true;
      if (typeof sync === 'function') sync();
      refreshMotionEditor();
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (!_meDrag || ev.pointerId !== _meDrag.pointerId || _meDrag.mode !== 'key') return;
    const g = _meGeom;
    const dx = ev.clientX - _meDrag.startX;
    const dy = ev.clientY - _meDrag.startY;
    if (!_meDrag.moved && Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    // Horizontal drag: retime key(s) (move to another frame) when no key collision.
    if (g && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 4) {
      const pos = motionGraphPos(ev);
      if (pos) {
        const nf = motionFrameFromX(g, pos.x);
        const delta = nf - _meDrag.f;
        if (delta !== 0) {
          const s = timelineScene();
          const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
          const sel = Array.isArray(_meDrag.sel) && _meDrag.sel.length ? _meDrag.sel.slice().sort((a,b)=>a-b) : [_meDrag.f];
          const maxF = (typeof frames!=='undefined' && frames && frames.length) ? (frames.length-1) : 9999;
          let targets;
          if(ev.altKey && sel.length>1){
            const center=(sel[0]+sel[sel.length-1])/2;
            const baseSpan=Math.max(1,(sel[sel.length-1]-sel[0])/2);
            const factor=Math.max(0.1,(baseSpan+delta)/baseSpan);
            targets = sel.map(f=>Math.round(center + (f-center)*factor));
          } else {
            targets = sel.map(f=>f+delta);
          }
          const inBounds = targets.every(f=>f>=0 && f<=maxF);
          const occupied = targets.some(tf => { const ex = meKeyAt(tr, tf); return ex && sel.indexOf(+ex.f)===-1; });
          if (inBounds && !occupied) {
            const copies = sel.map(f=>{ const k=meKeyAt(tr,f); return k?JSON.parse(JSON.stringify(k)):null; }).filter(Boolean);
            if (copies.length === sel.length) {
              sel.forEach(f=>window.AvaTimeline.removeLayerKey(s, cur.l, f));
              const remap = new Map();
              copies.forEach((copy,idx)=>{
                const oldF = +sel[idx];
                const tf = targets[idx];
                remap.set(oldF, tf);
                copy.f = tf;
                const matrix = window.AvaTimeline.propsToMatrix(copy.props || window.AvaTimeline.fullPropsFromMatrix([1,0,0,1,0,0]));
                const nk = window.AvaTimeline.setLayerTransformKey(s, cur.l, tf, matrix, copy.ease || 'linear');
                if (nk && copy.props) nk.props = Object.assign({}, copy.props);
                if (nk && copy.propEase && typeof copy.propEase==='object') nk.propEase = Object.assign({}, copy.propEase);
              });
              try{ if(window.AvaTimeline && typeof window.AvaTimeline.remapLayerSpanEndpoints==='function') window.AvaTimeline.remapLayerSpanEndpoints(s, cur.l, remap); }catch(_){ }
              _meSel = new Set(targets);
              _meDrag.sel = targets;
              _meDrag.f = nf;
              _meDrag.moved = true;
              _meDrag.movedFrame = true;
              if (cur.f !== nf) timelineGoFrame(nf + 1);
              commitTimelineScene();
              if (typeof sync === 'function') sync();
              refreshMotionEditor();
            }
          }
        }
      }
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    let newDisp = _meDrag.startDisp - (dy / _meDrag.plotH) * (_meDrag.max - _meDrag.min);
    if (_meDrag.prop === 'opacity') newDisp = Math.max(0, Math.min(1, newDisp));
    if (Math.abs(newDisp - _meDrag.lastDisp) < 1e-9) return;
    const dispDelta = newDisp - _meDrag.startDisp;
    _meDrag.moved = true;
    _meDrag.lastDisp = newDisp;
    const sel = Array.isArray(_meDrag.sel) && _meDrag.sel.length ? _meDrag.sel : [_meDrag.f];
    const vals = sel.map(ff => (_meDrag.startVals && Number.isFinite(_meDrag.startVals[ff])) ? _meDrag.startVals[ff] : _meDrag.startDisp);
    const vMin = Math.min.apply(null, vals);
    const vMax = Math.max.apply(null, vals);
    const vCenter = (vMin + vMax) / 2;
    const scaleMode = !!ev.altKey && sel.length > 1;
    const vRange = Math.max(1e-6, vMax - vMin);
    const scale = scaleMode ? Math.max(0.05, 1 + (dispDelta / Math.max(0.5, vRange))) : 1;
    sel.forEach(function(ff){
      const baseDisp = (_meDrag.startVals && Number.isFinite(_meDrag.startVals[ff])) ? _meDrag.startVals[ff] : (_meDrag.startDisp);
      let v = scaleMode ? (vCenter + (baseDisp - vCenter) * scale) : (baseDisp + dispDelta);
      if (_meDrag.prop === 'opacity') v = Math.max(0, Math.min(1, v));
      const raw = meDispToRaw(_meDrag.prop, v);
      applyMotionKeyValueRaw(ff, _meDrag.prop, raw);
    });
    commitTimelineScene();
    if (typeof sync === 'function') sync();
    if (ev.preventDefault) ev.preventDefault();
  }
  function onMotionGraphPointerUp(ev) {
    if (_meDrag && _meDrag.mode==='boxHandle' && ev.pointerId === _meDrag.pointerId) {
      const cv = el('meGraph'); if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
      if (_meDrag.moved) { commitTimelineScene(); if (typeof sync === 'function') sync(); refreshMotionEditor(); }
      _meDrag = null;
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && _meDrag.mode==='spanCreate' && ev.pointerId === _meDrag.pointerId) {
      const cv = el('meGraph'); if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
      const maxF = (typeof frames!=='undefined'&&frames&&frames.length)?(frames.length-1):9999;
      const a = Math.max(0, Math.min(maxF, Math.min(+_meDrag.startFrame||0, +_meDrag.curFrame||0)));
      const b = Math.max(0, Math.min(maxF, Math.max(+_meDrag.startFrame||0, +_meDrag.curFrame||0)));
      if (b > a && canTimelineEdit()) {
        const kind = (el('tlSpanKind') && el('tlSpanKind').value) || 'motion';
        const ease = selectedMotionEase();
        const sS = timelineScene();
        const m0 = (typeof currentLayerMatrix==='function') ? currentLayerMatrix(cur.l, a) : [1,0,0,1,0,0];
        const m1 = (typeof currentLayerMatrix==='function') ? currentLayerMatrix(cur.l, b) : [1,0,0,1,0,0];
        runTimelineEdit('Create span (graph)', function(){
          if (window.AvaTimeline && typeof window.AvaTimeline.ensureLayerTransformKey==='function') {
            window.AvaTimeline.ensureLayerTransformKey(sS, cur.l, a, m0, ease);
            window.AvaTimeline.ensureLayerTransformKey(sS, cur.l, b, m1, ease);
          }
          if (window.AvaTimeline && typeof window.AvaTimeline.setLayerSpan === 'function') {
            window.AvaTimeline.setLayerSpan(sS, cur.l, a, b, kind, ease);
            return true;
          }
          return false;
        });
        const fromEl=el('tlSpanFrom'), toEl=el('tlSpanTo'); if(fromEl) fromEl.value=String(a+1); if(toEl) toEl.value=String(b+1);
        if(typeof notify==='function') notify('Span created: '+(a+1)+'-'+(b+1)+' ('+kind+', endpoint keys ensured)');
      }
      _meDrag = null;
      drawMotionGraph();
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meDrag && (_meDrag.mode==='spanEdge' || _meDrag.mode==='spanBody') && ev.pointerId === _meDrag.pointerId) {
      const cv = el('meGraph'); if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
      if (_meDrag.moved) {
        // For span edge drag, ensure endpoint key exists at moved edge
        if(_meDrag.mode==='spanEdge'){
          const sS = timelineScene(); const trS = sS ? window.AvaTimeline.getLayerTrack(sS, cur.l) : null;
          const spansS = (trS && Array.isArray(trS.spans)) ? trS.spans : [];
          const sp = spansS[_meDrag.spanIndex];
          if(sp && window.AvaTimeline && typeof window.AvaTimeline.ensureLayerTransformKey==='function'){
            const fi = (_meDrag.edge==='from') ? (+sp.from||0) : (+sp.to||0);
            const m = (typeof currentLayerMatrix==='function') ? currentLayerMatrix(cur.l, fi) : [1,0,0,1,0,0];
            window.AvaTimeline.ensureLayerTransformKey(sS, cur.l, fi, m, sp.ease||'linear');
          }
        }
        // For spanBody drag, also move keys that were inside the original span (deeper span-model integration)
        if(_meDrag.mode==='spanBody'){
          const sS = timelineScene(); const trS = sS ? window.AvaTimeline.getLayerTrack(sS, cur.l) : null;
          const kin = Array.isArray(_meDrag.keysInSpan) ? _meDrag.keysInSpan : [];
          const from = (+_meDrag._lastFrom!=null)?+_meDrag._lastFrom:(+_meDrag.startFrom||0);
          const actualDelta = from - (+_meDrag.startFrom||0);
          const maxF = (typeof frames!=='undefined'&&frames&&frames.length)?(frames.length-1):9999;
          if(kin.length && trS && Array.isArray(trS.keyframes) && actualDelta!==0){
            const targets = kin.map(k=>({oldF:+k.f, newF:Math.max(0, Math.min(maxF, +k.f + actualDelta)), copy:k.copy}));
            const movingOld = new Set(targets.map(t=>t.oldF));
            const occupied = new Set(trS.keyframes.map(k=>+k.f).filter(f=>!movingOld.has(f)));
            const ok = targets.every(t=>!occupied.has(t.newF)) && (new Set(targets.map(t=>t.newF)).size===targets.length);
            if(ok){
              trS.keyframes = trS.keyframes.filter(k=>!movingOld.has(+k.f));
              const remap = new Map();
              targets.forEach(t=>{
                remap.set(t.oldF,t.newF);
                const copy = JSON.parse(JSON.stringify(t.copy));
                copy.f = t.newF;
                const matrix = window.AvaTimeline.propsToMatrix(copy.props || window.AvaTimeline.fullPropsFromMatrix([1,0,0,1,0,0]));
                const nk = window.AvaTimeline.setLayerTransformKey(sS, cur.l, t.newF, matrix, copy.ease || 'linear');
                if (nk && copy.props) nk.props = Object.assign({}, copy.props);
                if (nk && copy.propEase && typeof copy.propEase==='object') nk.propEase = Object.assign({}, copy.propEase);
              });
              try{ if(window.AvaTimeline && typeof window.AvaTimeline.remapLayerSpanEndpoints==='function') window.AvaTimeline.remapLayerSpanEndpoints(sS, cur.l, remap); }catch(_){ }
            }
          }
        }
        commitTimelineScene(); if (typeof sync === 'function') sync(); refreshMotionEditor();
      }
      else {
        const sS = timelineScene(); const trS = sS ? window.AvaTimeline.getLayerTrack(sS, cur.l) : null;
        const spansS = (trS && Array.isArray(trS.spans)) ? trS.spans : [];
        const sp = spansS[_meDrag.spanIndex];
        if(sp){ const fromEl=el('tlSpanFrom'), toEl=el('tlSpanTo'), kindEl=el('tlSpanKind'); if(fromEl) fromEl.value=String((+sp.from||0)+1); if(toEl) toEl.value=String((+sp.to||0)+1); if(kindEl&&sp.kind) kindEl.value=String(sp.kind); if(sp.ease!=null) setMotionEaseControls(sp.ease); syncMotionEaseUI(); }
      }
      _meDrag = null;
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (_meBox && ev.pointerId === _meBox.pointerId) {
      const b = _meBox; _meBox = null;
      const cv = el('meGraph');
      if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
      const x0=Math.min(b.x0,b.x1), x1=Math.max(b.x0,b.x1), y0=Math.min(b.y0,b.y1), y1=Math.max(b.y0,b.y1);
      const isClick = Math.abs(x1-x0) < 3 && Math.abs(y1-y0) < 3;
      if (!isClick && _meGeom && Array.isArray(_meGeom.points)) {
        if (!b.additive) _meSel = new Set();
        for (const p of _meGeom.points) {
          if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) _meSel.add(p.f);
        }
      } else if (isClick && !b.additive) {
        _meSel = new Set();
      }
      drawMotionGraph();
      return;
    }
    if (_meCurveDrag && ev.pointerId === _meCurveDrag.pointerId) {
      const d = _meCurveDrag; _meCurveDrag = null;
      const cv = el('meGraph');
      if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
      if (d.moved) {
        commitTimelineScene();
        if (typeof sync === 'function') sync();
        refreshMotionEditor();
      }
      if (ev.preventDefault) ev.preventDefault();
      return;
    }
    if (!_meDrag || ev.pointerId !== _meDrag.pointerId) return;
    const d = _meDrag;
    _meDrag = null;
    const cv = el('meGraph');
    if (cv && cv.releasePointerCapture) { try { cv.releasePointerCapture(ev.pointerId); } catch (e) {} }
    if (d.moved) {
      commitTimelineScene();
      const changed = pushTimelineHistory(d.before, captureTimeline(), d.movedFrame ? 'Move key in graph' : 'Edit key value from graph');
      if (changed) notify((d.movedFrame ? 'Key moved to frame ' : 'Key value updated at frame ') + (d.f + 1));
      if (typeof sync === 'function') sync();
    } else if (motionEditorOpen()) {
      drawMotionGraph();
    }
  }
  function onMotionGraphDblClick(ev) {
    if (window.__procBlock && window.__procBlock()) return;
    if (!motionEditorOpen() || !_meGeom) return;
    if (_meGeom.mode === 'speed') { notify('Speed graph is read-only — switch to Value graph to edit key values'); return; }
    if (!motionActionAllowed()) return;
    const pos = motionGraphPos(ev);
    if (!pos) return;
    const g = _meGeom;
    const fi = motionFrameFromX(g, pos.x);
    const prop = motionSelectedProp();
    const disp = motionGraphValueFromY(g, pos.y);
    const clamped = prop === 'opacity' ? Math.max(0, Math.min(1, disp)) : disp;
    const raw = meDispToRaw(prop, clamped);
    const s = timelineScene();
    const existing = s ? window.AvaTimeline.layerKeyAt(s, cur.l, fi) : null;
    const r = runTimelineEdit(existing ? 'Update motion key from graph' : 'Add motion key from graph', function () {
      return applyMotionKeyValueRaw(fi, prop, raw);
    });
    if (r.changed) {
      if (cur.f !== fi) timelineGoFrame(fi + 1);
      notify((existing ? 'Key updated' : 'Key added') + ' at frame ' + (fi + 1) + ' (' + meMeta(prop).label + ')');
      if (typeof sync === 'function') sync();
      else refreshMotionEditor();
    }
  }
  function initMotionEditorUI() {
    const toggle = el('meToggle');
    if (toggle) toggle.onclick = function () { setMotionEditorOpen(!motionEditorOpen()); };
    const propSel = el('meProp');
    if (propSel) propSel.onchange = function () { refreshMotionEditor(); };
    const keySel = el('meKey');
    if (keySel) keySel.onchange = function () {
      const raw = keySel.value;
      if (raw === '') return;
      const f = Math.round(+raw);
      if (!Number.isFinite(f)) return;
      if (cur.f !== f) timelineGoFrame(f + 1);
      else refreshMotionEditor();
    };
    const valInp = el('meVal');
    if (valInp) {
      valInp.onkeydown = function (e) {
        if (e.key === 'Enter') { e.preventDefault(); applyMotionValue(); }
        else if (e.key === 'Escape') { refreshMotionEditor(); }
      };
    }
    const applyBtn = el('meApply');
    if (applyBtn) applyBtn.onclick = applyMotionValue;
    const delBtn = el('meDel');
    if (delBtn) delBtn.onclick = deleteKeyHere;
    const resetBtn = el('meReset');
    if (resetBtn) resetBtn.onclick = function () {
      const prop = motionSelectedProp();
      const inp = el('meVal');
      if (inp) inp.value = meInputValue(prop, mePropDefault(prop));
      applyMotionValue();
    };
    const prevBtn = el('mePrev'), nextBtn = el('meNext');
    if (prevBtn) prevBtn.onclick = function () { jumpMotionKey(-1); };
    if (nextBtn) nextBtn.onclick = function () { jumpMotionKey(1); };
    const easeSel = el('meEase');
    if (easeSel) easeSel.onchange = function () { syncMotionEaseUI(); applyMotionEaseFromControls(); drawEaseGraph(); };
    ['meEaseX1', 'meEaseY1', 'meEaseX2', 'meEaseY2'].forEach(function (id) {
      const inp = el(id);
      if (!inp) return;
      inp.onchange = function () { applyMotionEaseFromControls(); drawEaseGraph(); };
      inp.onkeydown = function (e) {
        if (e.key === 'Enter') { e.preventDefault(); applyMotionEaseFromControls(); drawEaseGraph(); }
      };
    });
    const eg = el('meEaseGraph');
    if (eg) {
      eg.onpointerdown = onEaseGraphPointerDown;
      eg.onpointermove = onEaseGraphPointerMove;
      eg.onpointerup = onEaseGraphPointerUp;
      eg.onpointercancel = onEaseGraphPointerUp;
    }
    const easeCopyBtn = el('meEaseCopy');
    if (easeCopyBtn) easeCopyBtn.onclick = function () { _copiedEase = JSON.parse(JSON.stringify(selectedMotionEase())); notify('Ease copied'); };
    const easePasteBtn = el('meEasePaste');
    if (easePasteBtn) easePasteBtn.onclick = function () {
      if (!_copiedEase) { notify('Copy an ease first'); return; }
      setMotionEaseControls(_copiedEase);
      syncMotionEaseUI();
      applyMotionEaseFromControls();
      drawEaseGraph();
    };
    const curveAllBtn = el('meCurveAll');
    if (curveAllBtn) curveAllBtn.onclick = function () {
      if (!canTimelineEdit()) return;
      const s = timelineScene(); const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      const prop = motionSelectedProp();
      const seg = meCurrentSegment();
      const k = (tr && Array.isArray(tr.keyframes)) ? (seg ? tr.keyframes.find(x=>+x.f===+seg.a.f) : tr.keyframes.find(x=>+x.f===+cur.f)) : null;
      if(!k){ notify('No key/segment at current frame'); return; }
      const src = selectedMotionEase();
      if(!k.propEase || typeof k.propEase!=='object') k.propEase = {};
      ME_PROPS.forEach(function(mp){ k.propEase[mp.k] = JSON.parse(JSON.stringify(src)); });
      if(seg && seg.tr && Array.isArray(seg.tr.spans)){
        const sp = seg.tr.spans.find(x=>x && +x.from===+seg.a.f && +x.to===+seg.b.f);
        if(sp) sp.ease = JSON.parse(JSON.stringify(src));
      }
      commitTimelineScene(); if(typeof sync==='function') sync(); refreshMotionEditor(); notify('Applied '+prop+' ease to all props on this segment');
    };
    const propEaseClrBtn = el('mePropEaseClr');
    if (propEaseClrBtn) propEaseClrBtn.onclick = function () {
      if (!canTimelineEdit()) return;
      const s = timelineScene(); const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      const prop = motionSelectedProp();
      const seg = meCurrentSegment();
      const k = (tr && Array.isArray(tr.keyframes)) ? (seg ? tr.keyframes.find(x=>+x.f===+seg.a.f) : tr.keyframes.find(x=>+x.f===+cur.f)) : null;
      if(!k || !k.propEase || typeof k.propEase!=='object' || k.propEase[prop]==null){ notify('No per-property curve for '+prop+' on this key'); return; }
      delete k.propEase[prop];
      if(!Object.keys(k.propEase).length) delete k.propEase;
      commitTimelineScene(); if(typeof sync==='function') sync(); refreshMotionEditor(); notify('Cleared '+prop+' curve (using shared ease)'); 
    };
    const propEaseClrAllBtn = el('mePropEaseClrAll');
    if (propEaseClrAllBtn) propEaseClrAllBtn.onclick = function () {
      if (!canTimelineEdit()) return;
      const s = timelineScene(); const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      const seg = meCurrentSegment();
      const k = (tr && Array.isArray(tr.keyframes)) ? (seg ? tr.keyframes.find(x=>+x.f===+seg.a.f) : tr.keyframes.find(x=>+x.f===+cur.f)) : null;
      if(!k || !k.propEase || typeof k.propEase!=='object' || !Object.keys(k.propEase).length){ notify('No per-property curves on this key'); return; }
      delete k.propEase;
      commitTimelineScene(); if(typeof sync==='function') sync(); refreshMotionEditor(); notify('Cleared all per-property curves (using shared ease)');
    };
    const propCurveList = el('mePropCurveList');
    if (propCurveList) propCurveList.onchange = function () {
      const v = String(propCurveList.value||'');
      if(!v) return;
      const propSel = el('meProp');
      if(propSel){ propSel.value = v; propSel.dispatchEvent(new Event('change')); }
      else { refreshMotionEditor(); }
    };
    const meAllProps = el('meAllProps');
    if (meAllProps) meAllProps.onchange = function(){ refreshMotionEditor(); };
    const meGraphMode = el('meGraphMode');
    if (meGraphMode) meGraphMode.onchange = function(){ refreshMotionEditor(); };
    const meKeyMode = el('meKeyMode');
    if (meKeyMode) meKeyMode.onchange = function () {
      if (!canTimelineEdit()) { refreshMotionEditor(); return; }
      const mode = meKeyMode.value;
      const s = timelineScene();
      const k = s ? window.AvaTimeline.layerKeyAt(s, cur.l, cur.f) : null;
      if (!k) { notify('No key at frame ' + (cur.f + 1)); refreshMotionEditor(); return; }
      const before = captureTimeline();
      window.AvaTimeline.setLayerKeyMode(s, cur.l, cur.f, mode);
      commitTimelineScene();
      pushTimelineHistory(before, captureTimeline(), 'Set key interpolation mode');
      if (typeof sync === 'function') sync(); else refreshMotionEditor();
      refreshMotionEditor();
      notify('Key at frame ' + (cur.f + 1) + ' mode: ' + mode);
    };
    const mePropPreset = el('mePropPreset');
    if (mePropPreset) mePropPreset.onchange = function () {
      const v = mePropPreset.value;
      mePropPreset.value = '';
      if (!v) return;
      if (!canTimelineEdit()) return;
      const s = timelineScene(); const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      const prop = motionSelectedProp();
      const seg = meCurrentSegment();
      const k = (tr && Array.isArray(tr.keyframes)) ? (seg ? tr.keyframes.find(function(x){ return +x.f === +seg.a.f; }) : tr.keyframes.find(function(x){ return +x.f === +cur.f; })) : null;
      if (!k) { notify('No key/segment at current frame'); return; }
      const before = captureTimeline();
      if (!k.propEase || typeof k.propEase !== 'object') k.propEase = {};
      k.propEase[prop] = v;
      commitTimelineScene();
      pushTimelineHistory(before, captureTimeline(), 'Set per-property curve preset');
      if (typeof sync === 'function') sync(); else refreshMotionEditor();
      refreshMotionEditor();
      notify('Curve preset "' + v + '" applied to ' + prop);
    };
    const meCurveCopy = el('meCurveCopy');
    if (meCurveCopy) meCurveCopy.onclick = function () {
      const seg = meCurrentSegment();
      if (!seg) { notify('No segment at current frame'); return; }
      _copiedPropCurve = JSON.parse(JSON.stringify(meSegmentEase(seg, motionSelectedProp())));
      notify('Property curve copied (' + motionSelectedProp() + ')');
    };
    const meCurvePaste = el('meCurvePaste');
    if (meCurvePaste) meCurvePaste.onclick = function () {
      if (!canTimelineEdit()) return;
      if (!_copiedPropCurve) { notify('Copy a property curve first'); return; }
      const s = timelineScene(); const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      const prop = motionSelectedProp();
      const seg = meCurrentSegment();
      const k = (tr && Array.isArray(tr.keyframes)) ? (seg ? tr.keyframes.find(function(x){ return +x.f === +seg.a.f; }) : tr.keyframes.find(function(x){ return +x.f === +cur.f; })) : null;
      if (!k) { notify('No key/segment at current frame'); return; }
      const before = captureTimeline();
      if (!k.propEase || typeof k.propEase !== 'object') k.propEase = {};
      k.propEase[prop] = JSON.parse(JSON.stringify(_copiedPropCurve));
      commitTimelineScene();
      pushTimelineHistory(before, captureTimeline(), 'Paste per-property curve');
      if (typeof sync === 'function') sync(); else refreshMotionEditor();
      refreshMotionEditor();
      notify('Property curve pasted to ' + prop);
    };
    const keyCopyBtn = el('meKeyCopy');
    if (keyCopyBtn) keyCopyBtn.onclick = function () {
      if (!canTimelineEdit()) return;
      if (timelineRig()) { notify('Rig layers use pose keyframes (Keyframe pose), not transform timeline keys'); return; }
      const s = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
      const tr = s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      const k = (tr && Array.isArray(tr.keyframes)) ? tr.keyframes.find(function(x){ return +x.f === +cur.f; }) : null;
      if(!k){ notify('No key at current frame to copy'); return; }
      _copiedKey = JSON.parse(JSON.stringify(k));
      notify('Key copied (frame '+(cur.f+1)+')');
    };
    const keyPasteBtn = el('meKeyPaste');
    if (keyPasteBtn) keyPasteBtn.onclick = function () {
      if (!canTimelineEdit()) return;
      if (timelineRig()) { notify('Rig layers use pose keyframes (Keyframe pose), not transform timeline keys'); return; }
      if(!_copiedKey){ notify('Copy a key first'); return; }
      const copy = JSON.parse(JSON.stringify(_copiedKey));
      const f = cur.f;
      const r = runTimelineEdit('Paste timeline key', function(){
        const s=(typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null;
        if(!s) return;
        const props = copy.props ? JSON.parse(JSON.stringify(copy.props)) : null;
        if(props && window.AvaTimeline && window.AvaTimeline.setLayerKey){
          window.AvaTimeline.setLayerKey(s, cur.l, f, props, copy.ease || 'linear');
        } else if(window.AvaTimeline && window.AvaTimeline.setLayerTransformKey){
          const matrix = window.AvaTimeline.propsToMatrix(props || window.AvaTimeline.fullPropsFromMatrix([1,0,0,1,0,0]));
          window.AvaTimeline.setLayerTransformKey(s, cur.l, f, matrix, copy.ease || 'linear');
        }
      });
      if(r && r.changed){ if(typeof sync==='function') sync(); if(typeof render==='function') render(); refreshMotionEditor(); notify('Key pasted at frame '+(f+1)); }
    };
    const keysCopyRangeBtn = el('meKeysCopyRange');
    if (keysCopyRangeBtn) keysCopyRangeBtn.onclick = function () {
      if (!canTimelineEdit()) return;
      if (timelineRig()) { notify('Rig layers use pose keyframes (Keyframe pose), not transform timeline keys'); return; }
      const a=(typeof LO==='function')?LO():0, b=(typeof HI==='function')?HI():a;
      const s=(typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null;
      const tr=s ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
      const keys=(tr && Array.isArray(tr.keyframes)) ? tr.keyframes.filter(function(k){ const f=+k.f; return Number.isFinite(f) && f>=a && f<=b; }) : [];
      const spans=(tr && Array.isArray(tr.spans)) ? tr.spans.filter(function(sp){ const f0=+sp.from,f1=+sp.to; return Number.isFinite(f0)&&Number.isFinite(f1)&&f1>=a&&f0<=b; }) : [];
      if(!keys.length && !spans.length){ notify('No keys/spans in range '+(a+1)+'-'+(b+1)+' for this layer'); return; }
      _copiedKeyRange = { start:a, end:b,
        items: keys.map(function(k){ return { off:(+k.f)-a, key: JSON.parse(JSON.stringify(k)) }; }),
        spans: spans.map(function(sp){ return { offFrom:(+sp.from)-a, offTo:(+sp.to)-a, span: JSON.parse(JSON.stringify(sp)) }; })
      };
      notify('Copied '+keys.length+' key(s)'+(spans.length?(' + '+spans.length+' span(s)'):'')+' from range '+(a+1)+'-'+(b+1));
    };
    const keysPasteRangeBtn = el('meKeysPasteRange');
    if (keysPasteRangeBtn) keysPasteRangeBtn.onclick = function () {
      if (!canTimelineEdit()) return;
      if (timelineRig()) { notify('Rig layers use pose keyframes (Keyframe pose), not transform timeline keys'); return; }
      if(!_copiedKeyRange || ((!_copiedKeyRange.items||!_copiedKeyRange.items.length) && (!_copiedKeyRange.spans||!_copiedKeyRange.spans.length))){ notify('Copy range keys first'); return; }
      const base = cur.f;
      const maxF = (typeof frames!=='undefined' && frames && frames.length) ? (frames.length-1) : base;
      const r = runTimelineEdit('Paste timeline key range', function(){
        const s=(typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null;
        if(!s) return;
        (_copiedKeyRange.items||[]).forEach(function(it){
          const f = base + (+it.off||0);
          if(f<0 || f>maxF) return;
          const copy = it.key || {};
          const props = copy.props ? JSON.parse(JSON.stringify(copy.props)) : null;
          if(props && window.AvaTimeline && window.AvaTimeline.setLayerKey){
            window.AvaTimeline.setLayerKey(s, cur.l, f, props, copy.ease || 'linear');
          } else if(window.AvaTimeline && window.AvaTimeline.setLayerTransformKey){
            const matrix = window.AvaTimeline.propsToMatrix(props || window.AvaTimeline.fullPropsFromMatrix([1,0,0,1,0,0]));
            window.AvaTimeline.setLayerTransformKey(s, cur.l, f, matrix, copy.ease || 'linear');
          }
        });
        (_copiedKeyRange.spans||[]).forEach(function(it){
          const from = base + (+it.offFrom||0);
          const to = base + (+it.offTo||0);
          if(to<0 || from>maxF) return;
          const sp = it.span || {};
          const kind = sp.kind || 'motion';
          const ease = sp.ease || 'linear';
          if(window.AvaTimeline && window.AvaTimeline.setLayerSpan){
            window.AvaTimeline.setLayerSpan(s, cur.l, Math.max(0,from), Math.min(maxF,to), kind, ease);
          }
        });
      });
      if(r && r.changed){ if(typeof sync==='function') sync(); if(typeof render==='function') render(); refreshMotionEditor(); notify('Pasted '+((_copiedKeyRange.items||[]).length)+' key(s)'+(((_copiedKeyRange.spans||[]).length)?(' + '+_copiedKeyRange.spans.length+' span(s)'):'')+' starting at frame '+(base+1)); }
    };
    const cv = el('meGraph');
    if (cv) {
      cv.onpointerdown = onMotionGraphPointerDown;
      cv.onpointermove = onMotionGraphPointerMove;
      cv.onpointerup = onMotionGraphPointerUp;
      cv.onpointercancel = onMotionGraphPointerUp;
      cv.ondblclick = onMotionGraphDblClick;
    }
    if (!window.__meResizeBound) {
      window.__meResizeBound = true;
      window.addEventListener('resize', function () { if (motionEditorOpen()) drawMotionGraph(); });
    }
    syncMotionEaseUI();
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
    const sel = (_meSel && _meSel.size > 1) ? Array.from(_meSel).sort((a,b)=>a-b) : ( (_meSel && _meSel.size===1) ? Array.from(_meSel) : [cur.f] );
    const hasAny = sel.some(f=>window.AvaTimeline.layerKeyAt(s, cur.l, f));
    if (!hasAny) { notify('No layer key at frame ' + (cur.f + 1)); return; }
    const r = runTimelineEdit('Remove layer transform key(s)', function () {
      let removedAny=false;
      sel.forEach(function(f){
        const removed = window.AvaTimeline.removeLayerKey(s, cur.l, f);
        if (removed) removedAny=true;
      });
      if (removedAny) {
        const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
        if (tr && (!Array.isArray(tr.keyframes) || !tr.keyframes.length) &&
            !(Array.isArray(tr.spans) && tr.spans.length)) {
          window.AvaTimeline.clearLayerTrack(s, cur.l);
        }
      }
      return removedAny;
    });
    if (r.changed) { _meSel = new Set(); notify('Key(s) removed'); sync(); }
  }

  function jumpLayerKey(dir){
    if (typeof cur === 'undefined' || !cur) return;
    const s = timelineScene();
    const tr = window.AvaTimeline && window.AvaTimeline.getLayerTrack ? window.AvaTimeline.getLayerTrack(s, cur.l) : null;
    const keys = (tr && Array.isArray(tr.keyframes) ? tr.keyframes : []).map(k=>+k.f).filter(Number.isFinite).sort((a,b)=>a-b);
    if(!keys.length){ notify('No transform keyframes on active layer'); return; }
    let target=null;
    if(dir<0){ for(let i=keys.length-1;i>=0;i--){ if(keys[i] < cur.f){ target=keys[i]; break; } } if(target==null) target=keys[keys.length-1]; }
    else { for(let i=0;i<keys.length;i++){ if(keys[i] > cur.f){ target=keys[i]; break; } } if(target==null) target=keys[0]; }
    if(target==null) return;
    if(typeof go==='function') go(target); else { cur.f=target; if(typeof sync==='function') sync(); }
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

  function selectedTweenConfig(existing){
    const rotEl = el('tlRot');
    const orientEl = el('tlOrientPath');
    const orientOffEl = el('tlOrientOff');
    const tw = (existing && typeof existing==='object') ? JSON.parse(JSON.stringify(existing)) : {};
    const rot = rotEl ? rotEl.value : 'shortest';
    if(rot && rot!=='shortest') tw.rotateDir = rot; else delete tw.rotateDir;
    if(orientEl && orientEl.checked) tw.orient = true; else delete tw.orient;
    if(orientOffEl){
      const off = +orientOffEl.value;
      if(Number.isFinite(off) && Math.abs(off) > 1e-6) tw.orientOffset = Math.round(off * 100) / 100; else delete tw.orientOffset;
    }
    if(!(orientEl && orientEl.checked)) delete tw.orientOffset;
    if(existing && Array.isArray(existing.path) && existing.path.length>=2 && !tw.path) tw.path = JSON.parse(JSON.stringify(existing.path));
    if(!Array.isArray(tw.path) || tw.path.length < 2) delete tw.path;
    return (Object.keys(tw).length ? tw : null);
  }
  /* Find the guide layer that feeds the active tween span: current layer when marked
     guide, else the span's stored guideLayer while it is still a guide, else first
     visible guide layer in the stack. Returns -1 when none exists. */
  function findGuideLayerForSpan(sp){
    if(typeof LM==='undefined' || !Array.isArray(LM)) return -1;
    if(LM[cur.l] && LM[cur.l].guide) return cur.l;
    const tw = sp && sp.tween;
    if(tw && tw.guideLayer != null && LM[tw.guideLayer] && LM[tw.guideLayer].guide) return +tw.guideLayer;
    for(let i=0;i<LM.length;i++){ const m=LM[i]; if(m && m.guide && m.v && !m.maskRole && m.type!=='folder') return i; }
    return -1;
  }
  /* Read the guide layer's first vector shape at frame f as a list of path points. */
  function guideTweenPathAt(layerIdx, f){
    if(typeof frames==='undefined' || !Array.isArray(frames)) return null;
    const fi = Math.max(0, Math.min(frames.length-1, Math.round(+f||0)));
    const fr = frames[fi];
    const list = fr && fr.v && fr.v[layerIdx];
    if(!Array.isArray(list) || !list.length) return null;
    for(let i=0;i<list.length;i++){
      const shape = list[i];
      if(!shape || !Array.isArray(shape.p) || shape.p.length < 2) continue;
      const path = window.AvaTimeline.tweenPathFromVectorShape ? window.AvaTimeline.tweenPathFromVectorShape(shape) : null;
      if(path && path.length >= 2) return { path, shapeIndex: i };
    }
    return null;
  }
  /* Apply the guide layer's vector path to the active tween span: copies/paths the
     points, anchors the span endpoint keys' x/y to the path ends, and stores guideLayer. */
  function applyGuidePathToSpan(sp, guideIdx){
    if(!sp || !window.AvaTimeline) return false;
    if(guideIdx == null || guideIdx < 0) guideIdx = findGuideLayerForSpan(sp);
    if(guideIdx < 0){ notify('No guide layer found — mark a layer as guide (G in the Layers panel) with a vector shape'); return false; }
    const from = +sp.from, to = +sp.to;
    let gp = guideTweenPathAt(guideIdx, from);
    if(!gp) gp = guideTweenPathAt(guideIdx, cur.f);
    if(!gp){ notify('Guide layer has no vector shape with 2+ points to use as a motion path'); return false; }
    const path = JSON.parse(JSON.stringify(gp.path));
    const p0 = { x: path[0].x, y: path[0].y };
    const p1 = { x: path[path.length-1].x, y: path[path.length-1].y };
    if(!sp.tween || typeof sp.tween!=='object') sp.tween = {};
    sp.tween.path = path;
    sp.tween.guideLayer = guideIdx;
    const s = timelineScene();
    if(s){
      [ [from, p0], [to, p1] ].forEach(function(pair){
        const ff = pair[0], pp = pair[1];
        if(!Number.isFinite(+ff)) return;
        const k = window.AvaTimeline.layerKeyAt(s, cur.l, ff);
        const base = k ? Object.assign({}, k.props) : window.AvaTimeline.fullPropsFromMatrix((window.__currentLayerMatrix?window.__currentLayerMatrix(cur.l, ff):currentLayerMatrix(cur.l, ff)) || [1,0,0,1,0,0]);
        base.x = pp.x; base.y = pp.y;
        const nk = window.AvaTimeline.setLayerKey(s, cur.l, ff, base, k ? k.ease : 'linear');
        if(k && k.mode && nk) nk.mode = k.mode;
        const q = frames[ff] && frames[ff].c && frames[ff].c[cur.l];
        if(q && LM[cur.l] && LM[cur.l].type !== 'rig'){
          const m = window.AvaTimeline.propsToMatrix(nk ? nk.props : base);
          if(typeof setM === 'function') setM(q, m); else q._t = m;
        }
      });
    }
    return true;
  }
  function _tweenPathSelectedPoint(sp){
    if(!sp || !sp.tween || !Array.isArray(sp.tween.path)) return null;
    const i = _tweenPathEdit.selected;
    if(!Number.isInteger(i) || i < 0 || i >= sp.tween.path.length) return null;
    return sp.tween.path[i];
  }
  function selectedSpanFromInputs(){
    const s = timelineScene();
    if(!s || !window.AvaTimeline) return null;
    const tr = window.AvaTimeline.getLayerTrack(s, cur.l);
    if(!tr || !Array.isArray(tr.spans)) return null;
    const from = Math.round(Number((el('tlSpanFrom')||{}).value)) - 1;
    const to = Math.round(Number((el('tlSpanTo')||{}).value)) - 1;
    for(let i=0;i<tr.spans.length;i++){ const sp=tr.spans[i]; if(sp && +sp.from===from && +sp.to===to) return sp; }
    return explicitSpanCovering(tr, cur.f);
  }
  function syncTweenControlsFromSpan(sp){
    const rotEl=el('tlRot'), orientEl=el('tlOrientPath'), pathBtn=el('tlPathToggle'), clrBtn=el('tlPathClear');
    const tw = sp && sp.tween ? sp.tween : null;
    if(rotEl) rotEl.value = (tw && tw.rotateDir) ? tw.rotateDir : 'shortest';
    if(orientEl) orientEl.checked = !!(tw && tw.orient);
    const hasPath = !!(tw && Array.isArray(tw.path) && tw.path.length>=2);
    if(pathBtn){ pathBtn.textContent = (_tweenPathEdit.active && _tweenPathEdit.spanFrom===+(sp&&sp.from) && _tweenPathEdit.spanTo===+(sp&&sp.to)) ? 'Done path' : (hasPath?'Edit path':'Create path'); pathBtn.disabled = !sp; }
    if(clrBtn) clrBtn.disabled = !hasPath;
    const offEl = el('tlOrientOff');
    if(offEl) offEl.value = String((tw && Number.isFinite(+tw.orientOffset)) ? +tw.orientOffset : 0);
    const guideBtn = el('tlGuideUse');
    if(guideBtn){
      const gIdx = findGuideLayerForSpan(sp);
      guideBtn.disabled = !sp || gIdx < 0;
      guideBtn.title = gIdx >= 0 ? ('Use guide layer L' + (gIdx + 1) + ' vector path as this span\'s motion path (anchors endpoint keys)') : 'No guide layer found — mark a layer as guide (G) with a vector shape';
    }
    const peSel = el('tlPathEase');
    if(peSel){
      const selPt = _tweenPathSelectedPoint(sp);
      const canSeg = !!(selPt && tw && Array.isArray(tw.path) && _tweenPathEdit.selected < tw.path.length - 1);
      peSel.disabled = !canSeg;
      const val = canSeg && selPt.ease != null ? (typeof selPt.ease === 'string' ? selPt.ease : 'custom') : 'linear';
      peSel.value = ['linear','easein','easeout','easeinout','hold','custom'].indexOf(val) >= 0 ? val : 'linear';
      peSel.title = canSeg ? ('Ease for path segment ' + (_tweenPathEdit.selected + 1) + ' (selected path point)') : 'Click a motion-path point in Edit path mode to set its outgoing segment ease';
    }
    const info = el('tlTweenInfo');
    if(info){
      if(!sp) info.textContent = 'Tween: (select a Motion/Classic span)';
      else {
        const bits = [];
        bits.push('Tween: ' + ((tw && tw.rotateDir) ? ('rot ' + tw.rotateDir) : 'rot auto'));
        if(tw && tw.orient) bits.push('orient' + (Number.isFinite(+tw.orientOffset) && +tw.orientOffset ? (' ' + (+tw.orientOffset > 0 ? '+' : '') + (+tw.orientOffset) + '°') : ''));
        if(hasPath){
          const peCount = tw.path.filter(function(p){ return p && p.ease != null; }).length;
          bits.push('path ' + tw.path.length + ' pts' + (tw.guideLayer != null ? (' · guide L' + (+tw.guideLayer + 1)) : '') + (peCount ? (' · ' + peCount + ' seg ease') : ''));
          if(_tweenPathEdit.active && _tweenPathEdit.selected >= 0) bits.push('sel pt ' + (_tweenPathEdit.selected + 1));
        } else bits.push('no path');
        info.textContent = bits.join(' · ');
      }
    }
  }
  function ensureSpanTweenPath(sp){
    if(!sp) return null;
    const s = timelineScene();
    const from=+sp.from, to=+sp.to;
    const m0 = (window.__currentLayerMatrix?window.__currentLayerMatrix(cur.l,from):currentLayerMatrix(cur.l,from)) || [1,0,0,1,0,0];
    const m1 = (window.__currentLayerMatrix?window.__currentLayerMatrix(cur.l,to):currentLayerMatrix(cur.l,to)) || [1,0,0,1,0,0];
    const p0={x:+m0[4]||0,y:+m0[5]||0};
    const p1={x:+m1[4]||0,y:+m1[5]||0};
    if(!sp.tween || typeof sp.tween!=='object') sp.tween={};
    if(!Array.isArray(sp.tween.path) || sp.tween.path.length<2){
      const mid={x:(p0.x+p1.x)/2, y:(p0.y+p1.y)/2 - Math.max(30, Math.hypot(p1.x-p0.x,p1.y-p0.y)*0.2)};
      sp.tween.path=[p0, mid, p1];
    } else {
      // keep endpoints anchored to key positions
      sp.tween.path[0].x=p0.x; sp.tween.path[0].y=p0.y;
      sp.tween.path[sp.tween.path.length-1].x=p1.x; sp.tween.path[sp.tween.path.length-1].y=p1.y;
    }
    return sp.tween.path;
  }
  const _tweenPathEdit = { active:false, layer:null, spanFrom:null, spanTo:null, drag:null, selected:-1 };
  function _activeTweenSpan(){
    const s=timelineScene(); if(!s||!window.AvaTimeline) return null;
    const tr=window.AvaTimeline.getLayerTrack(s,cur.l); if(!tr) return null;
    const sp=explicitSpanCovering(tr,cur.f);
    if(sp) return sp;
    return selectedSpanFromInputs();
  }
  function _setTweenPathEdit(active){
    const sp=_activeTweenSpan();
    if(active && (!sp || (sp.kind!=='motion' && sp.kind!=='classic'))){ notify('Select a Motion/Classic span first (set From/To over a span)'); return; }
    _tweenPathEdit.active = !!active;
    if(_tweenPathEdit.active && sp){
      _tweenPathEdit.layer = cur.l; _tweenPathEdit.spanFrom=+sp.from; _tweenPathEdit.spanTo=+sp.to; _tweenPathEdit.selected=-1;
      if(!sp.tween) sp.tween={};
      ensureSpanTweenPath(sp);
      if(window.__commitTimelineScene) window.__commitTimelineScene();
    } else {
      _tweenPathEdit.drag=null; _tweenPathEdit.selected=-1;
    }
    syncTweenControlsFromSpan(sp);
    if(typeof render==='function') render();
  }
  window.__drawTweenPathOverlay = function(cx){
    const sp=_activeTweenSpan();
    if(!sp || !sp.tween || !Array.isArray(sp.tween.path) || sp.tween.path.length<2) return;
    if(!_tweenPathEdit.active) return;
    const pts=sp.tween.path;
    cx.save();
    cx.strokeStyle='rgba(77,163,255,.95)'; cx.lineWidth=2; cx.setLineDash([6,4]);
    cx.beginPath(); cx.moveTo(pts[0].x,pts[0].y);
    for(let i=1;i<pts.length;i++){
      const c=window.AvaTimeline.tweenSegmentControls?null:null; // draw sampled curve
    }
    // sample curve for display
    for(let i=1;i<=48;i++){ const s=window.AvaTimeline.sampleTweenPath(pts,i/48); if(s) cx.lineTo(s.x,s.y); }
    cx.stroke(); cx.setLineDash([]);
    // handles
    for(let i=1;i<pts.length-1;i++){
      const p=pts[i], hIn=p.hIn||{x:0,y:0}, hOut=p.hOut||{x:0,y:0};
      cx.strokeStyle='rgba(255,180,80,.8)'; cx.lineWidth=1;
      cx.beginPath(); cx.moveTo(p.x+hIn.x,p.y+hIn.y); cx.lineTo(p.x,p.y); cx.lineTo(p.x+hOut.x,p.y+hOut.y); cx.stroke();
      cx.fillStyle='rgba(255,180,80,.95)';
      cx.beginPath(); cx.arc(p.x+hIn.x,p.y+hIn.y,3.5,0,Math.PI*2); cx.fill();
      cx.beginPath(); cx.arc(p.x+hOut.x,p.y+hOut.y,3.5,0,Math.PI*2); cx.fill();
    }
    pts.forEach((p,i)=>{
      cx.fillStyle = i===0||i===pts.length-1 ? '#ffd166' : '#4da3ff';
      cx.strokeStyle='#111'; cx.lineWidth=1.5;
      cx.beginPath(); cx.arc(p.x,p.y, i===0||i===pts.length-1?5:4,0,Math.PI*2); cx.fill(); cx.stroke();
    });
    cx.fillStyle='rgba(0,0,0,.65)'; cx.fillRect(8,8,280,22);
    cx.fillStyle='#fff'; cx.font='12px sans-serif'; cx.fillText('Motion path: drag points/handles, dbl-click point to delete, click path to add point', 14, 23);
    cx.restore();
  };
  function _hitTweenPath(pt){
    const sp=_activeTweenSpan(); if(!sp||!sp.tween||!Array.isArray(sp.tween.path)) return null;
    const pts=sp.tween.path;
    for(let i=0;i<pts.length;i++){
      const p=pts[i];
      if(Math.hypot(pt.x-p.x,pt.y-p.y)<=7) return {type:'pt',i};
      if(i>0 && i<pts.length-1){
        const hIn=p.hIn||{x:0,y:0}, hOut=p.hOut||{x:0,y:0};
        if(Math.hypot(pt.x-(p.x+hIn.x),pt.y-(p.y+hIn.y))<=6) return {type:'hIn',i};
        if(Math.hypot(pt.x-(p.x+hOut.x),pt.y-(p.y+hOut.y))<=6) return {type:'hOut',i};
      }
    }
    // insert on segment
    if(pts.length>=2){
      let best=null;
      for(let i=1;i<=60;i++){ const s=window.AvaTimeline.sampleTweenPath(pts,i/60); if(!s) continue; const d=Math.hypot(pt.x-s.x,pt.y-s.y); if(!best||d<best.d) best={d,prog:i/60}; }
      if(best && best.d<=8) return {type:'seg',prog:best.prog};
    }
    return null;
  }
  window.__tweenPathPointerDown = function(p,e){
    if(!_tweenPathEdit.active) return false;
    const sp=_activeTweenSpan(); if(!sp||!sp.tween) return false;
    ensureSpanTweenPath(sp);
    const hit=_hitTweenPath(p);
    if(!hit){
      // click off path but in edit mode: allow normal tools? no, consume to avoid accidental draws
      return false;
    }
    if(hit.type==='seg'){
      const ins=window.AvaTimeline.insertTweenPathPoint(sp.tween.path,p.x,p.y,999);
      sp.tween.path=ins.path;
      _tweenPathEdit.drag={type:'pt',i:ins.index};
      _tweenPathEdit.selected=ins.index;
      if(window.__commitTimelineScene) window.__commitTimelineScene();
      render(); return true;
    }
    if(hit.type==='pt' && e && e.detail>=2 && hit.i>0 && hit.i<sp.tween.path.length-1){
      sp.tween.path.splice(hit.i,1); _tweenPathEdit.drag=null; _tweenPathEdit.selected=-1; if(window.__commitTimelineScene) window.__commitTimelineScene(); render(); syncTweenControlsFromSpan(sp); return true;
    }
    _tweenPathEdit.drag=hit; _tweenPathEdit.selected=hit.i; if(hit.type!=='hIn' && hit.type!=='hOut') syncTweenControlsFromSpan(sp); render(); return true;
  };
  window.__tweenPathPointerMove = function(p){
    const d=_tweenPathEdit.drag; if(!_tweenPathEdit.active||!d) return false;
    const sp=_activeTweenSpan(); if(!sp||!sp.tween||!Array.isArray(sp.tween.path)) return false;
    const pt=sp.tween.path[d.i]; if(!pt) return false;
    if(d.type==='pt'){
      if(d.i===0 || d.i===sp.tween.path.length-1) return true; // endpoints follow keys
      pt.x=p.x; pt.y=p.y;
    } else if(d.type==='hIn'){ pt.hIn={x:p.x-pt.x,y:p.y-pt.y}; }
    else if(d.type==='hOut'){ pt.hOut={x:p.x-pt.x,y:p.y-pt.y}; }
    if(window.__commitTimelineScene) window.__commitTimelineScene();
    render();
    return true;
  };
  window.__tweenPathPointerUp = function(){
    if(!_tweenPathEdit.active||!_tweenPathEdit.drag) return false;
    _tweenPathEdit.drag=null;
    const sp=_activeTweenSpan();
    if(window.__commitTimelineScene) window.__commitTimelineScene();
    if(typeof save==='function') save();
    syncTweenControlsFromSpan(sp);
    return true;
  };
  /* Public test/debug hooks for the tween object + guide workflow. */
  window.__applyGuideToSpan = function(from, to){
    if(!canTimelineEdit()) return false;
    const s=timelineScene(); if(!s) return false;
    const tr=window.AvaTimeline.getLayerTrack(s,cur.l); if(!tr||!Array.isArray(tr.spans)) return false;
    let sp=null;
    if(from!=null && to!=null) sp=tr.spans.find(function(x){ return x && +x.from===+from && +x.to===+to; }) || null;
    if(!sp) sp=_activeTweenSpan();
    if(!sp) return false;
    const gIdx=findGuideLayerForSpan(sp);
    if(gIdx<0) return false;
    let ok=false;
    const before=window.__captureTimeline?window.__captureTimeline():null;
    runTimelineEdit('Use guide path for span', function(){ ok=applyGuidePathToSpan(sp, gIdx); return ok; });
    if(ok){
      if(window.__commitTimelineScene) window.__commitTimelineScene();
      if(window.__pushTimelineHistory && before) window.__pushTimelineHistory(before, window.__captureTimeline(), 'Use guide path for span');
      syncTweenControlsFromSpan(sp);
      if(typeof sync==='function') sync(); else render();
    }
    return ok;
  };
  window.__tweenPathEditSetSelected = function(i){
    _tweenPathEdit.selected=Number.isInteger(i)?i:-1;
    const sp=_activeTweenSpan(); syncTweenControlsFromSpan(sp);
    return _tweenPathEdit.selected;
  };
  window.__tweenDebugInfo = function(){
    const sp=_activeTweenSpan();
    return {
      active: !!_tweenPathEdit.active, selected: _tweenPathEdit.selected,
      span: sp ? { from:+sp.from, to:+sp.to, kind:sp.kind||'motion', tween: sp.tween ? JSON.parse(JSON.stringify(sp.tween)) : null } : null
    };
  };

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
    const existing = (window.AvaTimeline.getLayerTrack(s,cur.l)||{}).spans || [];
    const prev = existing.find(sp=>sp && +sp.from===fi0 && +sp.to===fi1);
    const tween = selectedTweenConfig(prev && prev.tween);
    const r = runTimelineEdit('Add layer span', function () {
      window.AvaTimeline.ensureLayerTransformKey(s, cur.l, fi0, m0, ease);
      window.AvaTimeline.ensureLayerTransformKey(s, cur.l, fi1, m1, ease);
      const q0 = frames[fi0] && frames[fi0].c && frames[fi0].c[cur.l];
      const q1 = frames[fi1] && frames[fi1].c && frames[fi1].c[cur.l];
      if (q0) { if (typeof setM === 'function') setM(q0, m0); else q0._t = m0; }
      if (q1) { if (typeof setM === 'function') setM(q1, m1); else q1._t = m1; }
      return window.AvaTimeline.setLayerSpan(s, cur.l, fi0, fi1, kind, ease, tween);
    });
    if (r.changed) {
      const created = (had0 ? 0 : 1) + (had1 ? 0 : 1);
      notify('Span added: frames ' + from + '\u2013' + to + ' (' + kind + ', ' + easeLabel(ease) + ')' + (tween?' + tween object':'') +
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
    if (window.__procBlock && window.__procBlock()) return;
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
    if (window.__procBlock && window.__procBlock()) return;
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

  function remapTkDeleteRange(from, to) {
    const src = (typeof TK !== 'undefined' && TK) ? TK : {};
    const nt = {};
    const len = to - from + 1;
    for (const k in src) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      const arr = Array.isArray(src[k]) ? src[k] : [];
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it) continue;
        const f = +it.f;
        if (f >= from && f <= to) continue;
        const cp = clone(it);
        if (f > to) cp.f = f - len;
        out.push(cp);
      }
      out.sort(function (x, y) { return (+x.f) - (+y.f); });
      nt[k] = out;
    }
    return nt;
  }

  function remapSceneMetaInsert(at, count) {
    const sc = timelineScene();
    if (!sc) return;
    function shiftList(list) {
      if (!Array.isArray(list)) return;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c && Number.isFinite(+c.f) && +c.f >= at) c.f = +c.f + count;
      }
    }
    shiftList(sc.fx);
    shiftList(sc.flashes);
    if (Array.isArray(sc.caps)) {
      for (let i = 0; i < sc.caps.length; i++) {
        const c = sc.caps[i];
        if (!c) continue;
        if (Number.isFinite(+c.a) && +c.a >= at) c.a = +c.a + count;
        if (Number.isFinite(+c.b) && +c.b >= at) c.b = +c.b + count;
      }
    }
  }

  function remapSceneMetaDelete(from, to) {
    const sc = timelineScene();
    if (!sc) return;
    const len = to - from + 1;
    function delList(list) {
      if (!Array.isArray(list)) return;
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i];
        if (!c) continue;
        const f = +c.f;
        if (f >= from && f <= to) list.splice(i, 1);
        else if (f > to) c.f = f - len;
      }
    }
    delList(sc.fx);
    delList(sc.flashes);
    if (Array.isArray(sc.caps)) {
      for (let i = sc.caps.length - 1; i >= 0; i--) {
        const c = sc.caps[i];
        if (!c) continue;
        const a = +c.a, b = +c.b;
        if (!Number.isFinite(a) || !Number.isFinite(b)) { sc.caps.splice(i, 1); continue; }
        if (b < from) continue;
        if (a > to) { c.a = a - len; c.b = b - len; continue; }
        if (a >= from && b <= to) { sc.caps.splice(i, 1); continue; }
        const na = a < from ? a : from;
        const nb = b > to ? b - len : from - 1;
        if (nb < na) { sc.caps.splice(i, 1); continue; }
        c.a = na; c.b = nb;
      }
    }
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
    if (window.__procBlock&&window.__procBlock()) return;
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
    if (window.__procBlock&&window.__procBlock()) return;
    if (isNestedEdit()) return;
    const s = timelineScene();
    if (!s) return;
    commitTimelineScene();
    const a = Math.round(+at);
    window.AvaTimeline.deleteFrame(s, a);
    commitAfterFrameRemap(remapTkDelete(a));
  };
  window.__timelineFramesInsertRange = function (at, count) {
    if (window.__procBlock&&window.__procBlock()) return false;
    if (isNestedEdit()) return false;
    const s = timelineScene();
    if (!s) return false;
    commitTimelineScene();
    const a = Math.round(+at), c = Math.round(+count);
    if (!Number.isFinite(a) || a < 0 || !Number.isFinite(c) || c < 1) return false;
    if (!window.AvaTimeline.insertFrameRange(s, a, c)) return false;
    remapSceneMetaInsert(a, c);
    commitAfterFrameRemap(remapTkInsert(a, c));
    return true;
  };
  window.__timelineFramesDeleteRange = function (from, to) {
    if (window.__procBlock&&window.__procBlock()) return false;
    if (isNestedEdit()) return false;
    const s = timelineScene();
    if (!s) return false;
    commitTimelineScene();
    const f0 = Math.round(+from), f1 = Math.round(+to);
    if (!Number.isFinite(f0) || !Number.isFinite(f1) || f0 < 0 || f1 < f0) return false;
    if (!window.AvaTimeline.deleteFrameRange(s, f0, f1)) return false;
    remapSceneMetaDelete(f0, f1);
    commitAfterFrameRemap(remapTkDeleteRange(f0, f1));
    return true;
  };
  window.__timelineFramesSwap = function (a, b) {
    if (window.__procBlock&&window.__procBlock()) return;
    if (isNestedEdit()) return;
    const s = timelineScene();
    if (!s) return;
    commitTimelineScene();
    window.AvaTimeline.swapFrames(s, a, b);
    commitAfterFrameRemap(remapTkSwap(Math.round(+a), Math.round(+b)));
  };
  function remapTkOrder(order) {
    const map = {};
    for (let i = 0; i < order.length; i++) map[Math.round(+order[i])] = i;
    function mapF(f) { f = Math.round(+f); return Object.prototype.hasOwnProperty.call(map, f) ? map[f] : f; }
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
        cp.f = mapF(+cp.f);
        out.push(cp);
      }
      out.sort(function (x, y) { return (+x.f) - (+y.f); });
      nt[k] = out;
    }
    return nt;
  }
  window.__timelineFramesReorder = function (order) {
    if (window.__procBlock&&window.__procBlock()) return false;
    if (isNestedEdit()) return false;
    const s = timelineScene();
    if (!s) return false;
    const ord = (order || []).map(function (v) { return Math.round(+v); });
    commitTimelineScene();
    if (!window.AvaTimeline.reorderFrames(s, ord)) return false;
    commitAfterFrameRemap(remapTkOrder(ord));
    return true;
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
    bind('tlKeyPrev', ()=>jumpLayerKey(-1));
    bind('tlKeyNext', ()=>jumpLayerKey(1));
    bind('tlTrackClear', clearTrackHere);
    bind('tlSpanAdd', addSpanFromInputs);
    bind('tlSpanDel', removeSpanHere);
    bind('tlSpanAuto', function () { setSpansModeClick('auto'); });
    bind('tlSpanHold', function () { setSpansModeClick('hold'); });
    bind('tlPathToggle', function(){ _setTweenPathEdit(!_tweenPathEdit.active); });
    bind('tlPathClear', function(){
      if(!canTimelineEdit()) return; const s=timelineScene(); const sp=_activeTweenSpan(); if(!sp||!sp.tween||!sp.tween.path){ notify('No motion path on selected span'); return; }
      runTimelineEdit('Clear motion path', function(){ if(sp.tween){ delete sp.tween.path; if(!Object.keys(sp.tween).length) delete sp.tween; } });
      _tweenPathEdit.active=false; _tweenPathEdit.drag=null; sync(); notify('Motion path cleared');
    });
    ['tlRot','tlOrientPath','tlOrientOff'].forEach(function(id){ const n=el(id); if(!n) return; n.addEventListener('change', function(){ const sp=_activeTweenSpan(); if(!sp) return; if(!canTimelineEdit()) return; const before=window.__captureTimeline?window.__captureTimeline():null; const tw=selectedTweenConfig(sp.tween); runTimelineEdit('Update span tween', function(){ if(tw) sp.tween=Object.assign({}, sp.tween||{}, tw); else if(sp.tween){ delete sp.tween.rotateDir; delete sp.tween.orient; delete sp.tween.orientOffset; if(!sp.tween.path && sp.tween.guideLayer==null) delete sp.tween; } }); if(window.__commitTimelineScene) window.__commitTimelineScene(); if(typeof save==='function') save(); syncTweenControlsFromSpan(sp); render(); }); });
    bind('tlGuideUse', function(){
      if(!canTimelineEdit()) return;
      const sp=_activeTweenSpan();
      if(!sp || (sp.kind!=='motion' && sp.kind!=='classic')){ notify('Select a Motion/Classic span first'); return; }
      const gIdx=findGuideLayerForSpan(sp);
      if(gIdx<0){ notify('No guide layer found — mark a layer as guide (G in Layers) and draw a vector shape on it'); return; }
      let ok=false;
      const before=window.__captureTimeline?window.__captureTimeline():null;
      runTimelineEdit('Use guide path for span', function(){ ok=applyGuidePathToSpan(sp, gIdx); return ok; });
      if(ok){
        if(window.__commitTimelineScene) window.__commitTimelineScene();
        if(window.__pushTimelineHistory && before) window.__pushTimelineHistory(before, window.__captureTimeline(), 'Use guide path for span');
        syncTweenControlsFromSpan(sp);
        if(typeof sync==='function') sync(); else render();
        notify('Motion path set from guide layer L' + (gIdx + 1) + ' (' + sp.tween.path.length + ' points)');
      }
    });
    const pathEaseSel = el('tlPathEase');
    if(pathEaseSel) pathEaseSel.addEventListener('change', function(){
      if(!canTimelineEdit()) return;
      const sp=_activeTweenSpan(); const selPt=_tweenPathSelectedPoint(sp);
      if(!sp || !selPt || _tweenPathEdit.selected >= sp.tween.path.length - 1){ notify('Click a motion-path point (Edit path) to choose its segment ease'); syncTweenControlsFromSpan(sp); return; }
      const v=pathEaseSel.value;
      if(v==='linear' || !v) delete selPt.ease; else selPt.ease=v;
      if(window.__commitTimelineScene) window.__commitTimelineScene();
      if(typeof save==='function') save();
      syncTweenControlsFromSpan(sp); render();
      notify('Path segment ' + (_tweenPathEdit.selected + 1) + ' ease: ' + v);
    });
    ['tlSpanFrom', 'tlSpanTo'].forEach(function (id) {
      const inp = el(id);
      if (!inp) return;
      inp.onkeydown = function (e) {
        if (e.key === 'Enter') { e.preventDefault(); addSpanFromInputs(); }
      };
    });
    const easeSel = el('tlEase');
    const syncEaseUI = function(){ const box=el('tlEaseCustom'); if(box) box.style.display = (easeSel && easeSel.value==='custom') ? 'inline-flex' : 'none'; };
    if (easeSel) { easeSel.addEventListener('change', syncEaseUI); syncEaseUI(); }
    initMotionEditorUI();
    _tlUIReady = true;
    refreshTimelineUI();
  }

  window.__timelineAfterBuild = function () { refreshTimelineUI(); if (typeof window.__renderDualTrack === 'function') { try { window.__renderDualTrack(); } catch (e) {} } };
  window.__timelineOnPlaybackTick = function () { syncTransport(); if (motionEditorOpen()) updateMotionDuringPlayback(); };
  window.__timelineGoFrame = timelineGoFrame;
  window.__timelineSetKey = setKeyHere;
  window.__timelineAddSpan = addSpanFromInputs;
  window.__motionEditorRefresh = refreshMotionEditor;
  window.__motionEditorGeom = function () {
    if (!_meGeom) return null;
    return {
      w: _meGeom.w, h: _meGeom.h, x0: _meGeom.x0, x1: _meGeom.x1, y0: _meGeom.y0, y1: _meGeom.y1,
      prop: _meGeom.prop, min: _meGeom.min, max: _meGeom.max, n: _meGeom.n,
      points: _meGeom.points.map(function (p) { return { f: p.f, x: p.x, y: p.y, val: p.val, raw: p.raw }; })
    };
  };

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

  window.__motionGraphInfo = function () {
    return _meGeom ? {
      mode: _meGeom.mode || 'value', prop: _meGeom.prop, n: _meGeom.n,
      points: (function () {
        const tr = timelineScene() ? window.AvaTimeline.getLayerTrack(timelineScene(), cur.l) : null;
        const keys = tr ? meTrackKeys(tr) : [];
        return keys.length;
      })()
    } : null;
  };

  initTimelineUI();
})();
