/* Rig renderer/export parity pass 2 (Queue item 27, post-57 C16):
   - Pure SVG filter + smear-trail helpers (Node + browser) exposed on
     window.AvaRigSVG / module.exports.
   - Vectorizes rig layer blur, color adjust, glow, drop shadow, tint and
     advanced color on SVG export via SVG filter primitives, and vectorizes
     automatic rig motion smear / per-limb velocity trails to match drawRigSmear.
   Limits (honest): chroma, bevel, gradient glow (gglow), 3D layer projection and
   velocity raster smear remain canvas-only; rig prop images stay raster; captions
   and flash overlays stay raster; SVG filters may render slightly differently
   from canvas shadows/blur across browsers. */
(function (root) {
  'use strict';

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { var n = +v; return (v != null && v !== '' && Number.isFinite(n)) ? n : d; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function f(n) { return String(Math.round((+n || 0) * 100) / 100); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var FX_DEFAULTS = {
    blur: { r: 4 },
    chroma: { shift: 3 },
    adjust: { sat: 100, hue: 0, bri: 100, con: 100, inv: false },
    glow: { r: 18, color: '#7df9ff', passes: 1 },
    shadow: { dx: 6, dy: 6, blur: 5, color: '#000000', alpha: 0.6 },
    bevel: { size: 2, hi: '#ffffff', lo: '#000000' },
    gglow: { r: 18, c1: '#7df9ff', c2: '#ff5fc7' },
    tint: { color: '#ff6600', amt: 35 },
    advcolor: { rm: 1, gm: 1, bm: 1, am: 1, ro: 0, go: 0, bo: 0, ao: 0 }
  };
  var SUPPORTED = { blur: 1, adjust: 1, glow: 1, shadow: 1, tint: 1, advcolor: 1 };

  function colorStr(v, d) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return d;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) s = '#' + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2) + s.charAt(3) + s.charAt(3);
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
    if (/^#[0-9a-fA-F]{8}$/.test(s)) return s.slice(0, 7).toLowerCase();
    if (/^(rgb|rgba)\(/i.test(s)) return s;
    if (/^[a-zA-Z]{3,20}$/.test(s)) return s.toLowerCase();
    return d;
  }
  function colorAlpha(v) {
    var s = String(v == null ? '' : v).trim();
    var m = /^rgba\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)$/i.exec(s);
    if (m) return { color: 'rgb(' + Math.round(clamp(+m[1], 0, 255)) + ',' + Math.round(clamp(+m[2], 0, 255)) + ',' + Math.round(clamp(+m[3], 0, 255)) + ')', alpha: clamp(+m[4], 0, 1) };
    if (/^#[0-9a-fA-F]{8}$/.test(s)) return { color: '#' + s.slice(1, 7).toLowerCase(), alpha: clamp(parseInt(s.slice(7, 9), 16) / 255, 0, 1) };
    if (/^#[0-9a-fA-F]{4}$/.test(s)) {
      var r = parseInt(s.charAt(1) + s.charAt(1), 16), g = parseInt(s.charAt(2) + s.charAt(2), 16), b = parseInt(s.charAt(3) + s.charAt(3), 16), a = parseInt(s.charAt(4) + s.charAt(4), 16) / 255;
      return { color: 'rgb(' + r + ',' + g + ',' + b + ')', alpha: clamp(a, 0, 1) };
    }
    return { color: colorStr(s, '#000000'), alpha: 1 };
  }

  function normEffect(it, idx) {
    if (!isObj(it)) return null;
    var type = String(it.type || '');
    var d = FX_DEFAULTS[type];
    if (!d) return null;
    var o = { id: String(it.id || ('fx_' + type + '_' + (idx || 0))), type: type, on: it.on !== false };
    if (type === 'blur') o.r = clamp(num(it.r, d.r), 0, 40);
    else if (type === 'chroma') o.shift = clamp(num(it.shift, d.shift), 0, 30);
    else if (type === 'adjust') {
      o.sat = clamp(num(it.sat, d.sat), 0, 200); o.hue = clamp(num(it.hue, d.hue), -180, 180);
      o.bri = clamp(num(it.bri, d.bri), 0, 200); o.con = clamp(num(it.con, d.con), 0, 200); o.inv = !!it.inv;
    } else if (type === 'glow') {
      o.r = clamp(num(it.r, d.r), 0, 80); o.color = colorStr(it.color, d.color); o.passes = Math.round(clamp(num(it.passes, d.passes), 1, 3));
    } else if (type === 'shadow') {
      o.dx = clamp(num(it.dx, d.dx), -200, 200); o.dy = clamp(num(it.dy, d.dy), -200, 200);
      o.blur = clamp(num(it.blur, d.blur), 0, 40); o.color = colorStr(it.color, d.color); o.alpha = clamp(num(it.alpha, d.alpha), 0, 1);
    } else if (type === 'bevel') {
      o.size = clamp(num(it.size, d.size), 0, 20); o.hi = colorStr(it.hi, d.hi); o.lo = colorStr(it.lo, d.lo);
    } else if (type === 'gglow') {
      o.r = clamp(num(it.r, d.r), 0, 80); o.c1 = colorStr(it.c1, d.c1); o.c2 = colorStr(it.c2, d.c2);
    } else if (type === 'tint') {
      o.color = colorStr(it.color, d.color); o.amt = clamp(num(it.amt, d.amt), 0, 100);
    } else if (type === 'advcolor') {
      o.rm = clamp(num(it.rm, d.rm), 0, 2); o.gm = clamp(num(it.gm, d.gm), 0, 2); o.bm = clamp(num(it.bm, d.bm), 0, 2); o.am = clamp(num(it.am, d.am), 0, 2);
      o.ro = clamp(num(it.ro, d.ro), -255, 255); o.go = clamp(num(it.go, d.go), -255, 255); o.bo = clamp(num(it.bo, d.bo), -255, 255); o.ao = clamp(num(it.ao, d.ao), -255, 255);
    }
    return o;
  }

  /* Mirror fxStackNormalizeList / fxStackFromLegacy from 01-state-render-timeline.js. */
  function layerEffects(m) {
    if (!isObj(m)) return [];
    var out = [], i, n;
    if (Array.isArray(m.fxStack)) {
      for (i = 0; i < m.fxStack.length; i++) { n = normEffect(m.fxStack[i], i); if (n) out.push(n); }
      return out;
    }
    var blur = num(m.blur, 0); if (blur > 0) out.push(normEffect({ id: 'fx_blur', type: 'blur', on: true, r: blur }, out.length));
    var sat = (m.sat == null ? 100 : num(m.sat, 100)), hue = num(m.hue, 0), bri = (m.bri == null ? 100 : num(m.bri, 100)), con = (m.con == null ? 100 : num(m.con, 100));
    if (sat !== 100 || hue !== 0 || bri !== 100 || con !== 100 || m.inv) out.push(normEffect({ id: 'fx_adjust', type: 'adjust', on: true, sat: sat, hue: hue, bri: bri, con: con, inv: !!m.inv }, out.length));
    var chrom = num(m.chroma, 0); if (chrom > 0) out.push(normEffect({ id: 'fx_chroma', type: 'chroma', on: true, shift: chrom }, out.length));
    var gRaw = num(m.glow, 0), gOn = (m.glowOn === undefined) ? (gRaw > 0) : !!m.glowOn, g = (gOn && gRaw > 0) ? gRaw : 0;
    if (g > 0) out.push(normEffect({ id: 'fx_glow', type: 'glow', on: true, r: g, color: m.glowC || '#7df9ff' }, out.length));
    var sh = num(m.shadow, 0);
    if (sh > 0) out.push(normEffect({ id: 'fx_shadow', type: 'shadow', on: true, dx: (m.sx == null ? 6 : num(m.sx, 6)), dy: (m.sy == null ? 6 : num(m.sy, 6)), blur: Math.max(1, sh / 2), color: m.shadowColor || '#000000', alpha: Math.min(1, sh) }, out.length));
    var ta = clamp(num(m.tintAmt, 0), 0, 100);
    if (ta > 0) out.push(normEffect({ id: 'fx_tint', type: 'tint', on: true, color: m.tintC || '#ff6600', amt: ta }, out.length));
    return out;
  }

  function buildFilterXml(id, items) {
    var safeId = String(id || 'rigfx').replace(/[^A-Za-z0-9_-]/g, '');
    var active = [];
    for (var i = 0; i < items.length; i++) if (items[i] && items[i].on !== false) active.push(items[i]);
    active = active.filter(function (it) { return it.type === 'blur' || it.type === 'glow' || it.type === 'shadow' || it.type === 'adjust' || it.type === 'tint' || it.type === 'advcolor'; });
    var unsupported = [];
    for (var u0 = 0; u0 < items.length; u0++) {
      var iu0 = items[u0];
      if (iu0 && iu0.on !== false && !SUPPORTED[iu0.type]) unsupported.push(iu0.type);
    }
    if (!active.length) return { id: null, xml: '', supported: [], unsupported: unsupported, hasFilter: false };
    var defs = [], cur = 'SourceGraphic', rc = 0;
    function nextName() { return 'r' + (++rc); }
    function push(prim) { defs.push(prim); }

    for (var k = 0; k < active.length; k++) {
      var it = active[k];
      if (it.type === 'blur') {
        if (it.r <= 0) continue;
        var bOut = nextName();
        push('<feGaussianBlur in="' + cur + '" stdDeviation="' + f(it.r) + '" result="' + bOut + '"/>');
        cur = bOut;
      } else if (it.type === 'adjust') {
        if (it.sat !== 100) {
          var sOut = nextName();
          push('<feColorMatrix in="' + cur + '" type="saturate" values="' + f(it.sat / 100) + '" result="' + sOut + '"/>');
          cur = sOut;
        }
        if (it.hue !== 0) {
          var hOut = nextName();
          push('<feColorMatrix in="' + cur + '" type="hueRotate" values="' + f(it.hue) + '" result="' + hOut + '"/>');
          cur = hOut;
        }
        var bri = it.bri / 100, con = it.con / 100;
        if (Math.abs(bri - 1) > 1e-4 || Math.abs(con - 1) > 1e-4) {
          var slope = bri * con, intercept = (1 - con) * 0.5 * bri;
          var aOut = nextName();
          push('<feComponentTransfer in="' + cur + '" result="' + aOut + '"><feFuncR type="linear" slope="' + f(slope) + '" intercept="' + f(intercept) + '"/><feFuncG type="linear" slope="' + f(slope) + '" intercept="' + f(intercept) + '"/><feFuncB type="linear" slope="' + f(slope) + '" intercept="' + f(intercept) + '"/></feComponentTransfer>');
          cur = aOut;
        }
        if (it.inv) {
          var iOut = nextName();
          push('<feComponentTransfer in="' + cur + '" result="' + iOut + '"><feFuncR type="table" tableValues="1 0"/><feFuncG type="table" tableValues="1 0"/><feFuncB type="table" tableValues="1 0"/></feComponentTransfer>');
          cur = iOut;
        }
      } else if (it.type === 'glow') {
        if (it.r <= 0) continue;
        var ca = colorAlpha(it.color);
        var passes = Math.max(1, Math.min(3, Math.round(it.passes || 1)));
        var mergeStr = '';
        for (var p = 0; p < passes; p++) {
          var rr = it.r * (p === 0 ? 1 : (p === 1 ? 0.55 : 0.25));
          var gbName = 'gw' + (++rc), gBlur = nextName(), gFlood = nextName(), gComp = nextName();
          push('<feGaussianBlur in="' + cur + '" stdDeviation="' + f(rr) + '" result="' + gBlur + '"/>');
          push('<feFlood flood-color="' + esc(ca.color) + '" flood-opacity="' + f(ca.alpha * (p === 0 ? 1 : (p === 1 ? 0.7 : 0.45))) + '" result="' + gFlood + '"/>');
          push('<feComposite in="' + gFlood + '" in2="' + gBlur + '" operator="in" result="' + gComp + '"/>');
          mergeStr += '<feMergeNode in="' + gComp + '"/>';
        }
        var gOut = nextName();
        push('<feMerge result="' + gOut + '">' + mergeStr + '<feMergeNode in="' + cur + '"/></feMerge>');
        cur = gOut;
      } else if (it.type === 'shadow') {
        var sc = colorAlpha(it.color);
        var shOut = nextName();
        push('<feDropShadow in="' + cur + '" dx="' + f(it.dx) + '" dy="' + f(it.dy) + '" stdDeviation="' + f(it.blur) + '" flood-color="' + esc(sc.color) + '" flood-opacity="' + f(Math.max(0, Math.min(1, it.alpha * sc.alpha))) + '" result="' + shOut + '"/>');
        cur = shOut;
      } else if (it.type === 'tint') {
        var ta = clamp(it.amt / 100, 0, 1);
        if (ta <= 0) continue;
        var tFlood = nextName(), tSil = nextName(), tAlpha = nextName(), tOut = nextName();
        push('<feFlood flood-color="' + esc(colorStr(it.color, '#ff6600')) + '" result="' + tFlood + '"/>');
        push('<feComposite in="' + tFlood + '" in2="' + cur + '" operator="in" result="' + tSil + '"/>');
        push('<feComponentTransfer in="' + tSil + '" result="' + tAlpha + '"><feFuncA type="linear" slope="' + f(ta) + '" intercept="0"/></feComponentTransfer>');
        push('<feMerge result="' + tOut + '"><feMergeNode in="' + cur + '"/><feMergeNode in="' + tAlpha + '"/></feMerge>');
        cur = tOut;
      } else if (it.type === 'advcolor') {
        var aOut2 = nextName();
        push('<feComponentTransfer in="' + cur + '" result="' + aOut2 + '"><feFuncR type="linear" slope="' + f(it.rm) + '" intercept="' + f(it.ro / 255) + '"/><feFuncG type="linear" slope="' + f(it.gm) + '" intercept="' + f(it.go / 255) + '"/><feFuncB type="linear" slope="' + f(it.bm) + '" intercept="' + f(it.bo / 255) + '"/><feFuncA type="linear" slope="' + f(it.am) + '" intercept="' + f(it.ao / 255) + '"/></feComponentTransfer>');
        cur = aOut2;
      }
    }
    var supported = active.map(function (it) { return it.type; });
    var xml = '<filter id="' + safeId + '" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB">' + defs.join('') + '</filter>';
    return { id: safeId, xml: xml, supported: supported, unsupported: unsupported, hasFilter: defs.length > 0 };
  }

  function buildRigLayerFilter(m, id) {
    var items = layerEffects(m);
    var res = buildFilterXml(id, items);
    if (!res.hasFilter) return { id: null, xml: '', supported: [], unsupported: res.unsupported, hasFilter: false };
    return res;
  }

  /* Match drawRigSmear in 14-gap-fixes.js. */
  var SMEAR_SEGS = [['hip', 'lKn', 1], ['lKn', 'lFo', 1], ['hip', 'rKn', 1], ['rKn', 'rFo', 1], ['lSh', 'lEl', 1], ['lEl', 'lHa', 1], ['rSh', 'rEl', 1], ['rEl', 'rHa', 1], ['neck', 'hip', 0]];
  function smearTrails(pose, prevPose, opts) {
    opts = opts || {};
    if (opts.enabled === false) return [];
    if (!pose || !prevPose || pose === prevPose) return [];
    var st = (typeof opts.stretch === 'function') ? opts.stretch : function (p) { return (p && p.j) ? p.j : {}; };
    var j, pj;
    try { j = st(pose); pj = st(prevPose); } catch (_) { return []; }
    if (!j || !pj) return [];
    var autoSmear = opts.autoSmear !== false;
    var limB = opts.limB == null ? 0 : Math.max(0, +opts.limB || 0);
    var limbOnly = !!opts.limbOnly;
    var width = opts.width == null ? 6 : +opts.width || 6;
    var color = opts.color || '#16202b';
    var trails = [];
    for (var si = 0; si < SMEAR_SEGS.length; si++) {
      var seg = SMEAR_SEGS[si], a = seg[0], b = seg[1], isLimb = seg[2];
      var A = j[a], B = j[b], PA = pj[a], PB = pj[b];
      if (!A || !B || !PA || !PB) continue;
      var speed = (Math.hypot(A.x - PA.x, A.y - PA.y) + Math.hypot(B.x - PB.x, B.y - PB.y)) / 2;
      if (autoSmear && speed >= 18) {
        var alpha = Math.min(0.28, speed / 220), steps = Math.min(4, Math.max(2, Math.round(speed / 18)));
        for (var s = 1; s <= steps; s++) {
          var t = s / (steps + 1);
          trails.push({
            kind: 'auto', x1: A.x - (A.x - PA.x) * t, y1: A.y - (A.y - PA.y) * t,
            x2: B.x - (B.x - PB.x) * t, y2: B.y - (B.y - PB.y) * t,
            width: Math.max(2, width * (1 + speed / 120) * (1 - t * 0.35)),
            opacity: alpha * (1 - t * 0.5), color: color
          });
        }
      }
      if (limB > 0 && speed > 1 && (!limbOnly || isLimb)) {
        var len = Math.min(30, limB * Math.min(3, speed / 10)), vsteps = Math.max(2, Math.ceil(len / 3));
        for (var s2 = 1; s2 <= vsteps; s2++) {
          var t2 = s2 / vsteps;
          trails.push({
            kind: 'vel', x1: A.x - (A.x - PA.x) * t2 * 0.35, y1: A.y - (A.y - PA.y) * t2 * 0.35,
            x2: B.x - (B.x - PB.x) * t2 * 0.35, y2: B.y - (B.y - PB.y) * t2 * 0.35,
            width: Math.max(1, width * (1 - t2 * 0.25)),
            opacity: Math.max(0.03, 0.18 * (1 - t2)), color: color
          });
        }
      }
      if (trails.length > 240) break;
    }
    return trails.slice(0, 240);
  }

  function trailsToSVG(trails) {
    if (!Array.isArray(trails) || !trails.length) return '';
    var parts = [];
    for (var i = 0; i < trails.length; i++) {
      var t = trails[i];
      if (!t) continue;
      parts.push('<line data-kind="' + esc(t.kind || 'auto') + '" x1="' + f(t.x1) + '" y1="' + f(t.y1) + '" x2="' + f(t.x2) + '" y2="' + f(t.y2) + '" stroke="' + esc(t.color || '#16202b') + '" stroke-width="' + f(t.width) + '" stroke-linecap="round" stroke-opacity="' + String(Math.round(clamp(t.opacity, 0, 1) * 1000) / 1000) + '"/>');
    }
    return parts.length ? '<g data-rig-smear="1">' + parts.join('') + '</g>' : '';
  }

  var API = {
    version: 1,
    FX_DEFAULTS: FX_DEFAULTS,
    layerEffects: layerEffects,
    normEffect: normEffect,
    buildFilterXml: buildFilterXml,
    buildRigLayerFilter: buildRigLayerFilter,
    smearTrails: smearTrails,
    trailsToSVG: trailsToSVG,
    _colorAlpha: colorAlpha,
    _colorStr: colorStr
  };
  root.AvaRigSVG = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
