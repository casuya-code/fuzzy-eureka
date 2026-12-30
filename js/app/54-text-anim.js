/* Text animation pass 2 helpers (Queue item 28, post-57 C17):
   - Per-character animation states (typewriter/fade/pop/wave).
   - Attached vector stroke sampling for custom text-on-path.
   - Embedded font record sanitization + persistence helpers.
   Pure helpers run in Node and browser via window.AvaTextAnim / module.exports.
   Limits (honest): per-character animation is frame/time driven (no interactive
   runtime input/forms or physics); custom text path samples selected vector stroke
   geometry (bezier handles included, up to 300 points) and does not live-link back
   to later stroke edits; text shaping still uses canvas/OpenType advances without
   full ligature/contextual/bidi shaping. */
(function (root) {
  'use strict';

  var CHAR_MODES = ['', 'typewriter', 'fade', 'pop', 'wave'];
  var MAX_PATH_POINTS = 300;
  var MAX_FONTS = 8;
  var MAX_FONT_DATA = 16 * 1024 * 1024;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { var n = +v; return (v != null && v !== '' && Number.isFinite(n)) ? n : d; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round4(v) { return Math.round(v * 10000) / 10000; }

  function animSettings(t) {
    t = isObj(t) ? t : {};
    var rawMode = String(t.charAnim == null ? '' : t.charAnim).toLowerCase();
    var mode = CHAR_MODES.indexOf(rawMode) >= 0 ? rawMode : '';
    return {
      mode: mode,
      stagger: clamp(num(t.charStagger, 2), 0, 30),
      duration: clamp(num(t.charDuration, 8), 1, 60),
      amp: clamp(num(t.charAmp, 12), 0, 80)
    };
  }

  function easeOutCubic(u) { u = clamp(u, 0, 1); var k = 1 - u; return 1 - k * k * k; }

  function charState(t, tf, index, count) {
    var s = animSettings(t);
    var time = num(tf, 0) - Math.max(0, index | 0) * s.stagger;
    var base = { mode: s.mode, alpha: 1, scale: 1, dx: 0, dy: 0, rot: 0, visible: true, time: time };
    if (!s.mode) return base;
    if (s.mode === 'typewriter') {
      base.visible = time >= -1e-6;
      base.alpha = base.visible ? 1 : 0;
      return base;
    }
    if (s.mode === 'wave') {
      var phase = (time / s.duration) * Math.PI * 2;
      base.dy = Math.sin(phase) * s.amp;
      base.rot = Math.cos(phase) * 0.12;
      base.visible = true;
      base.alpha = 1;
      return base;
    }
    var u = clamp(time / s.duration, 0, 1);
    var e = easeOutCubic(u);
    if (s.mode === 'fade') {
      base.alpha = e;
      base.visible = e > 0.001;
      return base;
    }
    if (s.mode === 'pop') {
      base.alpha = e;
      base.scale = 0.4 + 0.6 * e;
      base.dy = (1 - e) * s.amp;
      base.visible = e > 0.001;
      return base;
    }
    return base;
  }

  function normPoint(p) {
    if (Array.isArray(p)) {
      var x = +p[0], y = +p[1];
      return (Number.isFinite(x) && Number.isFinite(y)) ? { x: x, y: y } : null;
    }
    if (isObj(p)) {
      var ox = +p.x, oy = +p.y;
      return (Number.isFinite(ox) && Number.isFinite(oy)) ? { x: ox, y: oy } : null;
    }
    return null;
  }

  function dedupePoints(pts) {
    var out = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (!out.length || Math.hypot(p.x - out[out.length - 1].x, p.y - out[out.length - 1].y) > 1e-4) out.push(p);
    }
    return out;
  }

  function polyMetrics(pts) {
    var segs = [], total = 0;
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= 1e-9) continue;
      segs.push({ a: a, b: b, d: d, start: total });
      total += d;
    }
    return { segs: segs, total: total };
  }

  function pathPoint(pts, offset, totalWidth) {
    var valid = normalizePathPoints(pts, MAX_PATH_POINTS);
    var m = polyMetrics(valid);
    if (!m.segs.length) return { x: 0, y: 0, rot: 0, len: 0, clamped: true };
    var off = num(offset, 0);
    var tw = num(totalWidth, 0);
    if (tw > m.total && m.total > 0) off *= (m.total / tw) * 0.98;
    var target = m.total / 2 + off;
    var clamped = Math.max(0, Math.min(m.total, target));
    var seg = m.segs[m.segs.length - 1];
    for (var i = 0; i < m.segs.length; i++) {
      if (clamped <= m.segs[i].start + m.segs[i].d + 1e-9) { seg = m.segs[i]; break; }
    }
    var t = clamp((clamped - seg.start) / seg.d, 0, 1);
    return {
      x: seg.a.x + (seg.b.x - seg.a.x) * t,
      y: seg.a.y + (seg.b.y - seg.a.y) * t,
      rot: Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x),
      len: m.total,
      clamped: target < -1e-9 || target > m.total + 1e-9
    };
  }

  function normalizePathPoints(points, max) {
    max = Math.max(2, Math.min(MAX_PATH_POINTS, Math.round(num(max, MAX_PATH_POINTS))));
    if (!Array.isArray(points)) return [];
    var pts = [];
    for (var i = 0; i < points.length; i++) { var p = normPoint(points[i]); if (p) pts.push(p); }
    pts = dedupePoints(pts);
    if (pts.length < 2) return [];
    var m = polyMetrics(pts);
    if (!m.segs.length) return [];
    if (pts.length <= max) return pts;
    var out = [], step = m.total / (max - 1);
    for (var k = 0; k < max; k++) {
      var target = k * step, seg = m.segs[m.segs.length - 1];
      for (var si = 0; si < m.segs.length; si++) {
        if (target <= m.segs[si].start + m.segs[si].d + 1e-9) { seg = m.segs[si]; break; }
      }
      var t = clamp((target - seg.start) / seg.d, 0, 1);
      out.push({ x: round4(seg.a.x + (seg.b.x - seg.a.x) * t), y: round4(seg.a.y + (seg.b.y - seg.a.y) * t) });
    }
    return out;
  }

  function sampleShapePath(points, opts) {
    opts = opts || {};
    if (!Array.isArray(points) || points.length < 2) return [];
    var steps = Math.max(1, Math.min(24, Math.round(num(opts.stepsPerSegment, 8))));
    var out = [];
    if (!Array.isArray(points[0])) {
      var simple = [];
      for (var si = 0; si < points.length; si++) { var sp = normPoint(points[si]); if (sp) simple.push(sp); }
      return normalizePathPoints(simple, MAX_PATH_POINTS);
    }
    function raw(i) { var r = points[i]; return [num(r && r[0], 0), num(r && r[1], 0), num(r && r[3], 0), num(r && r[4], 0), num(r && r[5], 0), num(r && r[6], 0)]; }
    for (var i = 0; i < points.length - 1; i++) {
      var a = raw(i), b = raw(i + 1);
      var c1x = a[0] + a[4], c1y = a[1] + a[5], c2x = b[0] + b[2], c2y = b[1] + b[3];
      var curved = !!(a[4] || a[5] || b[2] || b[3]);
      var n = curved ? steps : 1;
      for (var s = 0; s < n; s++) {
        var t = s / n, om = 1 - t;
        var x = om * om * om * a[0] + 3 * om * om * t * c1x + 3 * om * t * t * c2x + t * t * t * b[0];
        var y = om * om * om * a[1] + 3 * om * om * t * c1y + 3 * om * t * t * c2y + t * t * t * b[1];
        out.push({ x: round4(x), y: round4(y) });
      }
    }
    var last = normPoint(points[points.length - 1]);
    if (last) out.push({ x: round4(last.x), y: round4(last.y) });
    return normalizePathPoints(out, MAX_PATH_POINTS);
  }

  function attachPathFromShape(shapeOrPoints) {
    var raw = isObj(shapeOrPoints) && Array.isArray(shapeOrPoints.p) ? shapeOrPoints.p : shapeOrPoints;
    var abs = sampleShapePath(raw, { stepsPerSegment: 8 });
    if (abs.length < 2) return null;
    var m = polyMetrics(abs);
    if (m.total < 4) return null;
    var mid = pathPoint(abs, 0, 0);
    var rel = abs.map(function (p) { return { x: round4(p.x - mid.x), y: round4(p.y - mid.y) }; });
    rel = normalizePathPoints(rel, MAX_PATH_POINTS);
    return { points: rel, x: round4(mid.x), y: round4(mid.y), length: round4(m.total) };
  }

  function pathBrushMarkup(points, opts) {
    opts = opts || {};
    var pts = normalizePathPoints(points, MAX_PATH_POINTS);
    if (pts.length < 2) return '';
    var d = 'M ' + pts.map(function (p) { return (Math.round(p.x * 100) / 100) + ' ' + (Math.round(p.y * 100) / 100); }).join(' L ');
    return '<path d="' + d + '"/>';
  }

  function fontMimeFromDataUrl(dataUrl) {
    var m = /^data:(font\/[a-z0-9.+-]+);base64,/i.exec(String(dataUrl || ''));
    return m ? m[1].toLowerCase() : '';
  }
  function fontFormat(mime) {
    mime = String(mime || '').toLowerCase();
    if (mime === 'font/woff') return 'woff';
    if (mime === 'font/woff2') return 'woff2';
    if (mime === 'font/otf') return 'opentype';
    return 'truetype';
  }
  function escCss(v) { return String(v == null ? '' : v).replace(/["\\]/g, '\\$&'); }

  function sanitizeFontRecord(f) {
    if (!isObj(f)) return null;
    var family = String(f.family == null ? '' : f.family).trim().slice(0, 80);
    if (!/^[A-Za-z0-9_.-]{1,80}$/.test(family)) return null;
    var dataUrl = String(f.dataUrl == null ? '' : f.dataUrl);
    if (dataUrl.length > MAX_FONT_DATA) return null;
    if (!/^data:font\/(ttf|otf|woff|woff2);base64,[A-Za-z0-9+/=]+$/i.test(dataUrl)) return null;
    var mime = String(f.mime || '').toLowerCase();
    var dataMime = fontMimeFromDataUrl(dataUrl);
    if (mime !== 'font/ttf' && mime !== 'font/otf' && mime !== 'font/woff' && mime !== 'font/woff2') mime = dataMime || 'font/ttf';
    var name = String(f.name == null ? family : f.name).trim().slice(0, 80) || family;
    var bytes = num(f.bytes, Math.round(dataUrl.length * 0.75));
    if (!(bytes >= 0)) bytes = Math.round(dataUrl.length * 0.75);
    return { family: family, name: name, mime: mime, bytes: Math.round(bytes), dataUrl: dataUrl };
  }

  function sanitizeFonts(list) {
    if (!Array.isArray(list)) return [];
    var out = [], seen = Object.create(null);
    for (var i = 0; i < list.length && out.length < MAX_FONTS; i++) {
      var f = sanitizeFontRecord(list[i]);
      if (!f) continue;
      var k = f.family.toLowerCase();
      if (seen[k]) continue;
      seen[k] = true;
      out.push(f);
    }
    return out;
  }

  function fontCss(f) {
    var r = sanitizeFontRecord(f);
    if (!r) return '';
    return '@font-face{font-family:"' + escCss(r.family) + '";src:url("' + r.dataUrl + '") format("' + fontFormat(r.mime) + '");font-display:block;}';
  }

  var API = {
    version: 1,
    CHAR_MODES: CHAR_MODES,
    MAX_PATH_POINTS: MAX_PATH_POINTS,
    MAX_FONTS: MAX_FONTS,
    MAX_FONT_DATA: MAX_FONT_DATA,
    animSettings: animSettings,
    charState: charState,
    easeOutCubic: easeOutCubic,
    normalizePathPoints: normalizePathPoints,
    sampleShapePath: sampleShapePath,
    attachPathFromShape: attachPathFromShape,
    pathPoint: pathPoint,
    pathBrushMarkup: pathBrushMarkup,
    sanitizeFontRecord: sanitizeFontRecord,
    sanitizeFonts: sanitizeFonts,
    fontCss: fontCss,
    fontFormat: fontFormat
  };
  root.AvaTextAnim = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
