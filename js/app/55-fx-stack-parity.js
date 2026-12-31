/* Filter stack / color effects pass 3 helpers (Queues 29 & 30, post-57 C18):
   - Color-aware fx property values (hex/rgb/rgba parsing + interpolation).
   - SVG <filter> mapping for supported filter-stack items (blur, motion blur,
     adjust, glow, drop shadow, tint, advanced color) with unsupported detection
     for raster fallback (chroma, bevel, gradient glow).
   - Motion-blur stack item normalization + named color/animation preset library
     (built-ins, custom sanitization, JSON export/import merge).
   Pure helpers run in Node and browser via window.AvaFxParity / module.exports.
   Limits (honest): SVG mapping is an approximation for glow/contrast/motion blur
   and cannot express chroma/bevel/gradient glow (those force raster fallback in
   frame SVG export); color interpolation is RGB(A) linear between keys (no HSL
   hue-path interpolation); named presets replace/merge filter stacks only (they
   do not capture blend/2.5D/other layer properties). */
(function (root) {
  'use strict';

  var FX_DEFAULTS = {
    blur: { r: 6 },
    chroma: { shift: 3 },
    adjust: { sat: 100, hue: 0, bri: 100, con: 100, inv: false },
    glow: { r: 18, color: '#7df9ff', passes: 1 },
    shadow: { dx: 6, dy: 6, blur: 5, color: '#000000', alpha: 0.6 },
    bevel: { size: 2, hi: '#ffffff', lo: '#000000' },
    gglow: { r: 18, c1: '#7df9ff', c2: '#ff5fc7' },
    tint: { color: '#ff6600', amt: 50 },
    advcolor: { rm: 1, gm: 1, bm: 1, am: 1, ro: 0, go: 0, bo: 0, ao: 0 },
    mblur: { amt: 8, angle: 0 }
  };
  var FX_LABELS = {
    blur: 'Blur', chroma: 'Chroma', adjust: 'Color adjust', glow: 'Glow',
    shadow: 'Drop shadow', bevel: 'Bevel', gglow: 'Gradient glow',
    tint: 'Tint', advcolor: 'Advanced color', mblur: 'Motion blur'
  };
  var SVG_SUPPORTED = { blur: 1, mblur: 1, adjust: 1, glow: 1, shadow: 1, tint: 1, advcolor: 1 };
  var COLOR_PARAMS = {
    glow: ['color'], shadow: ['color'], bevel: ['hi', 'lo'], gglow: ['c1', 'c2'],
    tint: ['color']
  };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, lo, hi, def) {
    var n = +v;
    if (v == null || v === '' || !Number.isFinite(n)) return def;
    return Math.max(lo, Math.min(hi, n));
  }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  function clampByte(v) { return Math.max(0, Math.min(255, Math.round(+v || 0))); }
  function clampAlpha(v) { return Math.max(0, Math.min(1, +v || 0)); }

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
        if ([r3, g3, b3, a3].every(Number.isFinite)) return [r3, g3, b3, clampAlpha(a3)];
        return null;
      }
      if (s.length === 6 || s.length === 8) {
        var r6 = parseInt(s.slice(0, 2), 16), g6 = parseInt(s.slice(2, 4), 16), b6 = parseInt(s.slice(4, 6), 16);
        var a6 = s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1;
        if ([r6, g6, b6, a6].every(Number.isFinite)) return [r6, g6, b6, clampAlpha(a6)];
        return null;
      }
      return null;
    }
    m = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/.exec(s);
    if (m) {
      var r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
      var a = m[4] == null ? 1 : Number(m[4]);
      if ([r, g, b, a].every(Number.isFinite)) return [clampByte(r), clampByte(g), clampByte(b), clampAlpha(a)];
    }
    return null;
  }
  function colorToCss(col) {
    var r = clampByte(col[0]), g = clampByte(col[1]), b = clampByte(col[2]), a = clampAlpha(col[3] == null ? 1 : col[3]);
    if (a >= 0.999) {
      return '#' + [r, g, b].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
    }
    return 'rgba(' + r + ',' + g + ',' + b + ',' + round4(a) + ')';
  }
  function normalizeColor(v, def) {
    var c = parseColor(v);
    return c ? colorToCss(c) : def;
  }
  function isColorValue(v) {
    if (typeof v !== 'string') return false;
    return !!parseColor(v);
  }
  function lerpColor(a, b, t) {
    if (a == null) return b;
    if (b == null) return a;
    var pa = parseColor(a), pb = parseColor(b);
    if (!pa || !pb) return t < 1 ? a : b;
    if (t <= 0) return colorToCss(pa);
    if (t >= 1) return colorToCss(pb);
    return colorToCss([
      pa[0] + (pb[0] - pa[0]) * t,
      pa[1] + (pb[1] - pa[1]) * t,
      pa[2] + (pb[2] - pa[2]) * t,
      pa[3] + (pb[3] - pa[3]) * t
    ]);
  }
  function isColorParam(type, param) {
    var arr = COLOR_PARAMS[String(type || '')];
    return !!(arr && arr.indexOf(String(param || '')) >= 0);
  }
  function isColorFxParamKey(key, stack) {
    var m = /^fx\.(.+)\.([A-Za-z0-9_]+)$/.exec(String(key || ''));
    if (!m) return false;
    var id = m[1], param = m[2];
    if (!Array.isArray(stack)) return param === 'color' || param === 'hi' || param === 'lo' || param === 'c1' || param === 'c2';
    for (var i = 0; i < stack.length; i++) {
      var it = stack[i];
      if (it && String(it.id) === id && isColorParam(it.type, param)) return true;
    }
    return false;
  }

  function normalizeItem(it, idx) {
    if (!isObj(it)) return null;
    var type = String(it.type || '');
    var d = FX_DEFAULTS[type];
    if (!d) return null;
    var o = { id: String(it.id || ('fx_' + type + '_' + (idx || 0))), type: type, on: it.on !== false };
    if (type === 'blur') o.r = num(it.r, 0, 40, d.r);
    else if (type === 'chroma') o.shift = num(it.shift, 0, 30, d.shift);
    else if (type === 'adjust') {
      o.sat = num(it.sat, 0, 200, d.sat); o.hue = num(it.hue, -180, 180, d.hue);
      o.bri = num(it.bri, 0, 200, d.bri); o.con = num(it.con, 0, 200, d.con); o.inv = !!it.inv;
    } else if (type === 'glow') {
      o.r = num(it.r, 0, 80, d.r); o.color = normalizeColor(it.color, d.color);
      o.passes = Math.round(num(it.passes, 1, 3, d.passes));
    } else if (type === 'shadow') {
      o.dx = num(it.dx, -200, 200, d.dx); o.dy = num(it.dy, -200, 200, d.dy);
      o.blur = num(it.blur, 0, 40, d.blur); o.color = normalizeColor(it.color, d.color);
      o.alpha = num(it.alpha, 0, 1, d.alpha);
    } else if (type === 'bevel') {
      o.size = num(it.size, 0, 20, d.size); o.hi = normalizeColor(it.hi, d.hi); o.lo = normalizeColor(it.lo, d.lo);
    } else if (type === 'gglow') {
      o.r = num(it.r, 0, 80, d.r); o.c1 = normalizeColor(it.c1, d.c1); o.c2 = normalizeColor(it.c2, d.c2);
    } else if (type === 'tint') {
      o.color = normalizeColor(it.color, d.color); o.amt = num(it.amt, 0, 100, d.amt);
    } else if (type === 'advcolor') {
      o.rm = num(it.rm, 0, 2, d.rm); o.gm = num(it.gm, 0, 2, d.gm); o.bm = num(it.bm, 0, 2, d.bm); o.am = num(it.am, 0, 2, d.am);
      o.ro = num(it.ro, -255, 255, d.ro); o.go = num(it.go, -255, 255, d.go); o.bo = num(it.bo, -255, 255, d.bo); o.ao = num(it.ao, -255, 255, d.ao);
    } else if (type === 'mblur') {
      o.amt = num(it.amt, 0, 50, d.amt); o.angle = num(it.angle, -360, 360, d.angle);
    }
    return o;
  }
  function normalizeStack(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var it = normalizeItem(list[i], out.length);
      if (it) out.push(it);
    }
    return out;
  }

  function sanitizeFilterId(id) {
    var s = String(id == null ? 'fxfilter' : id).replace(/[^A-Za-z0-9_-]/g, '');
    if (!s || /^[^A-Za-z_]/.test(s)) s = 'fx' + s;
    return s;
  }

  function buildLayerFilter(list, id) {
    var stack = normalizeStack(list);
    var fid = sanitizeFilterId(id || 'fxsvg');
    var steps = [], supported = [], unsupported = [];
    var last = 'SourceGraphic';
    var counter = 0;
    function nr() { return fid + '_r' + (++counter); }
    function cmp(v) { return String(round4(v)); }
    function rgbLinear(slopeR, intR, slopeG, intG, slopeB, intB, result) {
      return '<feComponentTransfer in="' + esc(last) + '" result="' + esc(result) + '">' +
        '<feFuncR type="linear" slope="' + cmp(slopeR) + '" intercept="' + cmp(intR) + '"/>' +
        '<feFuncG type="linear" slope="' + cmp(slopeG) + '" intercept="' + cmp(intG) + '"/>' +
        '<feFuncB type="linear" slope="' + cmp(slopeB) + '" intercept="' + cmp(intB) + '"/>' +
        '<feFuncA type="identity"/></feComponentTransfer>';
    }
    for (var i = 0; i < stack.length; i++) {
      var it = stack[i];
      if (!it || !it.on) continue;
      var type = it.type;
      if (!SVG_SUPPORTED[type]) {
        if (unsupported.indexOf(type) < 0) unsupported.push(type);
        continue;
      }
      if (type === 'blur') {
        if (it.r <= 0) continue;
        var rb = nr();
        steps.push('<feGaussianBlur in="' + esc(last) + '" stdDeviation="' + cmp(it.r) + '" result="' + esc(rb) + '"/>');
        last = rb; supported.push(type);
      } else if (type === 'mblur') {
        if (it.amt <= 0) continue;
        var ang = (it.angle || 0) * Math.PI / 180;
        var sx = Math.max(0.05, Math.abs(Math.cos(ang)) * it.amt / 2);
        var sy = Math.max(0.05, Math.abs(Math.sin(ang)) * it.amt / 2);
        var rm = nr();
        steps.push('<feGaussianBlur in="' + esc(last) + '" stdDeviation="' + cmp(sx) + ' ' + cmp(sy) + '" result="' + esc(rm) + '"/>');
        last = rm; supported.push(type);
      } else if (type === 'adjust') {
        var anyA = false;
        if (it.sat !== 100) {
          var rs = nr();
          steps.push('<feColorMatrix in="' + esc(last) + '" type="saturate" values="' + cmp(it.sat / 100) + '" result="' + esc(rs) + '"/>');
          last = rs; anyA = true;
        }
        if (it.hue !== 0) {
          var rh = nr();
          steps.push('<feColorMatrix in="' + esc(last) + '" type="hueRotate" values="' + cmp(it.hue) + '" result="' + esc(rh) + '"/>');
          last = rh; anyA = true;
        }
        if (it.bri !== 100) {
          var rbr = nr(), kbr = it.bri / 100;
          steps.push(rgbLinear(kbr, 0, kbr, 0, kbr, 0, rbr));
          last = rbr; anyA = true;
        }
        if (it.con !== 100) {
          var rco = nr(), kco = it.con / 100, ico = 0.5 * (1 - kco);
          steps.push(rgbLinear(kco, ico, kco, ico, kco, ico, rco));
          last = rco; anyA = true;
        }
        if (it.inv) {
          var riv = nr();
          steps.push('<feComponentTransfer in="' + esc(last) + '" result="' + esc(riv) + '">' +
            '<feFuncR type="table" tableValues="1 0"/><feFuncG type="table" tableValues="1 0"/>' +
            '<feFuncB type="table" tableValues="1 0"/><feFuncA type="identity"/></feComponentTransfer>');
          last = riv; anyA = true;
        }
        if (anyA) supported.push(type);
      } else if (type === 'tint') {
        if (it.amt <= 0) continue;
        var colT = parseColor(it.color) || [255, 102, 0, 1];
        var aT = it.amt / 100, sT = 1 - aT;
        var rt = nr();
        steps.push(rgbLinear(sT, aT * colT[0] / 255, sT, aT * colT[1] / 255, sT, aT * colT[2] / 255, rt));
        last = rt; supported.push(type);
      } else if (type === 'advcolor') {
        var ra = nr();
        steps.push(rgbLinear(it.rm, it.ro / 255, it.gm, it.go / 255, it.bm, it.bo / 255, ra).replace(
          '<feFuncA type="identity"/>',
          '<feFuncA type="linear" slope="' + cmp(it.am) + '" intercept="' + cmp(it.ao / 255) + '"/>'
        ));
        last = ra; supported.push(type);
      } else if (type === 'shadow') {
        var bl = nr(), fl = nr(), cp = nr(), of = nr(), mg = nr();
        steps.push('<feGaussianBlur in="' + esc(last) + '" stdDeviation="' + cmp(Math.max(0, it.blur)) + '" result="' + esc(bl) + '"/>');
        steps.push('<feFlood flood-color="' + esc(it.color) + '" flood-opacity="' + cmp(it.alpha) + '" result="' + esc(fl) + '"/>');
        steps.push('<feComposite in="' + esc(fl) + '" in2="' + esc(bl) + '" operator="in" result="' + esc(cp) + '"/>');
        steps.push('<feOffset in="' + esc(cp) + '" dx="' + cmp(it.dx) + '" dy="' + cmp(it.dy) + '" result="' + esc(of) + '"/>');
        steps.push('<feMerge result="' + esc(mg) + '"><feMergeNode in="' + esc(of) + '"/><feMergeNode in="' + esc(last) + '"/></feMerge>');
        last = mg; supported.push(type);
      } else if (type === 'glow') {
        if (it.r <= 0) continue;
        var passes = Math.max(1, Math.min(3, Math.round(it.passes || 1)));
        var nodes = [];
        for (var p = 0; p < passes; p++) {
          var st = it.r * (p === 0 ? 1 : (p === 1 ? 0.55 : 0.25));
          var al = p === 0 ? 1 : (p === 1 ? 0.7 : 0.45);
          var gb = nr(), gf = nr(), gc = nr();
          steps.push('<feGaussianBlur in="' + esc(last) + '" stdDeviation="' + cmp(st) + '" result="' + esc(gb) + '"/>');
          steps.push('<feFlood flood-color="' + esc(it.color) + '" flood-opacity="' + cmp(al) + '" result="' + esc(gf) + '"/>');
          steps.push('<feComposite in="' + esc(gf) + '" in2="' + esc(gb) + '" operator="in" result="' + esc(gc) + '"/>');
          nodes.push('<feMergeNode in="' + esc(gc) + '"/>');
        }
        nodes.push('<feMergeNode in="' + esc(last) + '"/>');
        var gm = nr();
        steps.push('<feMerge result="' + esc(gm) + '">' + nodes.join('') + '</feMerge>');
        last = gm; supported.push(type);
      }
    }
    var hasFilter = steps.length > 0;
    var xml = '';
    if (hasFilter) {
      xml = '<filter id="' + esc(fid) + '" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">' + steps.join('') + '</filter>';
    }
    return {
      id: fid,
      xml: xml,
      supported: supported,
      unsupported: unsupported,
      hasFilter: hasFilter,
      rasterFallback: unsupported.length > 0,
      stack: stack
    };
  }

  var BUILTIN_PRESETS = [
    {
      name: 'Warm Film', category: 'color', builtin: true,
      stack: [
        { type: 'adjust', sat: 106, hue: -8, bri: 104, con: 108, inv: false },
        { type: 'tint', color: '#ff8a3d', amt: 12 }
      ]
    },
    {
      name: 'Cool Teal', category: 'color', builtin: true,
      stack: [
        { type: 'adjust', sat: 110, hue: 12, bri: 98, con: 105, inv: false },
        { type: 'tint', color: '#1fb6c9', amt: 18 }
      ]
    },
    {
      name: 'Noir', category: 'color', builtin: true,
      stack: [{ type: 'adjust', sat: 0, hue: 0, bri: 103, con: 136, inv: false }]
    },
    {
      name: 'Faded Vintage', category: 'color', builtin: true,
      stack: [
        { type: 'adjust', sat: 80, hue: 0, bri: 106, con: 88, inv: false },
        { type: 'tint', color: '#f2d6a2', amt: 18 }
      ]
    },
    {
      name: 'Cyberpunk', category: 'color', builtin: true,
      stack: [
        { type: 'adjust', sat: 135, hue: -20, bri: 100, con: 120, inv: false },
        { type: 'tint', color: '#ff2bd6', amt: 20 },
        { type: 'glow', r: 14, color: '#00f0ff', passes: 1 }
      ]
    },
    {
      name: 'Golden Hour', category: 'color', builtin: true,
      stack: [
        { type: 'adjust', sat: 112, hue: -10, bri: 108, con: 104, inv: false },
        { type: 'tint', color: '#ffb347', amt: 16 },
        { type: 'glow', r: 12, color: '#ffcc66', passes: 1 }
      ]
    },
    {
      name: 'Cold Steel', category: 'color', builtin: true,
      stack: [
        { type: 'adjust', sat: 85, hue: 8, bri: 96, con: 115, inv: false },
        { type: 'tint', color: '#6fa8dc', amt: 14 }
      ]
    },
    {
      name: 'VHS Drift', category: 'animation', builtin: true,
      stack: [
        { type: 'adjust', sat: 115, hue: 4, bri: 100, con: 108, inv: false },
        { type: 'tint', color: '#ff4fd8', amt: 8 },
        { type: 'mblur', amt: 8, angle: 0 }
      ]
    },
    {
      name: 'Action Blur', category: 'animation', builtin: true,
      stack: [
        { type: 'adjust', sat: 104, hue: 0, bri: 102, con: 115, inv: false },
        { type: 'mblur', amt: 16, angle: 0 }
      ]
    },
    {
      name: 'Dream Glow', category: 'animation', builtin: true,
      stack: [
        { type: 'adjust', sat: 90, hue: 0, bri: 105, con: 96, inv: false },
        { type: 'blur', r: 1.5 },
        { type: 'glow', r: 22, color: '#b388ff', passes: 2 }
      ]
    }
  ];

  function normPresetStack(stack) {
    var clean = normalizeStack(stack);
    return clean.map(function (it, i) {
      if (!it.id || /^fx_[A-Za-z0-9]+_\d+$/.test(it.id)) it.id = 'fx_' + it.type + '_' + i;
      return it;
    });
  }
  function sanitizePreset(p, idx) {
    if (!isObj(p)) return null;
    var name = String(p.name == null ? '' : p.name).trim().slice(0, 60);
    if (!name) return null;
    var rawStack = Array.isArray(p.stack) ? p.stack : (isObj(p.data) && Array.isArray(p.data.fxStack) ? p.data.fxStack : null);
    if (!rawStack) return null;
    var stack = normPresetStack(rawStack).slice(0, 12);
    if (!stack.length) return null;
    var cat = String(p.category || '').toLowerCase() === 'animation' ? 'animation' : 'color';
    var out = { name: name, category: cat, stack: stack };
    if (p.builtin) out.builtin = true;
    return out;
  }
  function clonePreset(p) {
    return { name: p.name, category: p.category, stack: JSON.parse(JSON.stringify(p.stack)), builtin: !!p.builtin };
  }
  function builtinPresets() {
    return BUILTIN_PRESETS.map(function (p, i) {
      var c = sanitizePreset(p, i);
      c.builtin = true;
      return c;
    });
  }
  function sanitizeLibrary(raw) {
    var arr = [];
    if (Array.isArray(raw)) arr = raw;
    else if (isObj(raw) && Array.isArray(raw.presets)) arr = raw.presets;
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var p = sanitizePreset(arr[i], i);
      if (!p) continue;
      var existing = -1;
      for (var j = 0; j < out.length; j++) if (out[j].name === p.name) { existing = j; break; }
      if (existing >= 0) out[existing] = p; else out.push(p);
    }
    return out.slice(0, 80);
  }
  function allPresets(custom) {
    var own = sanitizeLibrary(custom || []);
    var names = {};
    own.forEach(function (p) { names[p.name] = 1; });
    var out = own.map(clonePreset);
    builtinPresets().forEach(function (p) {
      if (!names[p.name]) out.push(clonePreset(p));
    });
    return out;
  }
  function findPreset(name, custom) {
    var arr = allPresets(custom || []);
    for (var i = 0; i < arr.length; i++) if (arr[i].name === name) return arr[i];
    return null;
  }
  function exportLibrary(custom) {
    return {
      version: 1,
      type: 'flipbook-color-presets',
      exportedAt: new Date().toISOString(),
      presets: allPresets(custom).map(function (p, i) { return sanitizePreset(p, i); })
    };
  }
  function importLibrary(raw, existing) {
    var incoming = [];
    if (Array.isArray(raw)) incoming = raw;
    else if (isObj(raw) && Array.isArray(raw.presets)) incoming = raw.presets;
    else if (isObj(raw) && raw.name) incoming = [raw];
    var lib = sanitizeLibrary(existing || []);
    var count = 0;
    for (var i = 0; i < incoming.length; i++) {
      var p = sanitizePreset(incoming[i], i);
      if (!p) continue;
      delete p.builtin;
      var idx = -1;
      for (var j = 0; j < lib.length; j++) if (lib[j].name === p.name) { idx = j; break; }
      if (idx >= 0) lib[idx] = p; else lib.push(p);
      count++;
    }
    return { library: lib.slice(0, 80), count: count };
  }
  function stackFromPreset(preset) {
    if (!isObj(preset) || !Array.isArray(preset.stack)) return [];
    var stamp = Date.now().toString(36);
    return normalizeStack(preset.stack).map(function (it, i) {
      return Object.assign({}, it, { id: 'fx_' + it.type + '_' + stamp + '_' + i });
    });
  }
  function applyPresetToStack(base, preset, mode) {
    var incoming = stackFromPreset(preset);
    if (!incoming.length) return normalizeStack(base || []);
    if (mode === 'merge') {
      var out = normalizeStack(base || []);
      incoming.forEach(function (it) {
        var idx = -1;
        for (var i = 0; i < out.length; i++) if (out[i].type === it.type) { idx = i; break; }
        if (idx >= 0) it.id = out[idx].id;
        if (idx >= 0) out[idx] = it; else out.push(it);
      });
      return out;
    }
    return incoming;
  }

  var api = {
    FX_DEFAULTS: FX_DEFAULTS,
    FX_LABELS: FX_LABELS,
    SVG_SUPPORTED: SVG_SUPPORTED,
    COLOR_PARAMS: COLOR_PARAMS,
    BUILTIN_PRESETS: BUILTIN_PRESETS,
    parseColor: parseColor,
    colorToCss: colorToCss,
    normalizeColor: normalizeColor,
    isColorValue: isColorValue,
    lerpColor: lerpColor,
    isColorParam: isColorParam,
    isColorFxParamKey: isColorFxParamKey,
    normalizeItem: normalizeItem,
    normalizeStack: normalizeStack,
    buildLayerFilter: buildLayerFilter,
    builtinPresets: builtinPresets,
    sanitizePreset: sanitizePreset,
    sanitizeLibrary: sanitizeLibrary,
    allPresets: allPresets,
    findPreset: findPreset,
    exportLibrary: exportLibrary,
    importLibrary: importLibrary,
    stackFromPreset: stackFromPreset,
    applyPresetToStack: applyPresetToStack
  };
  root.AvaFxParity = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Browser integration: named color/animation preset library UI + project persistence. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined' || !window.AvaFxParity) return;
  var FP = window.AvaFxParity;
  window.FX_COLOR_PRESETS = FP.sanitizeLibrary(window.FX_COLOR_PRESETS || window.__pendingFxColorPresets || []);
  window.__pendingFxColorPresets = null;

  function getCustom() {
    window.FX_COLOR_PRESETS = FP.sanitizeLibrary(window.FX_COLOR_PRESETS || []);
    return window.FX_COLOR_PRESETS;
  }
  window.__getFxColorPresets = function () { return JSON.parse(JSON.stringify(getCustom())); };
  window.__setFxColorPresets = function (arr) {
    window.FX_COLOR_PRESETS = FP.sanitizeLibrary(arr || []);
    renderColorPresetSelect();
    return window.FX_COLOR_PRESETS;
  };

  function renderColorPresetSelect() {
    var sel = document.getElementById('fxColorPreset');
    if (!sel) return;
    var cur = sel.value;
    var all = FP.allPresets(getCustom());
    sel.innerHTML = '<option value="">Color/anim preset?</option>' + all.map(function (p) {
      return '<option value="' + String(p.name).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '">' +
        String(p.name).replace(/&/g, '&amp;').replace(/</g, '&lt;') + (p.category === 'animation' ? ' (anim)' : '') + '</option>';
    }).join('');
    if (cur && all.some(function (p) { return p.name === cur; })) sel.value = cur;
  }
  window.__renderFxColorPresets = renderColorPresetSelect;

  function activeLayer() {
    try { return (typeof LM !== 'undefined' && LM && typeof cur !== 'undefined' && cur) ? LM[cur.l] : null; } catch (_) { return null; }
  }
  window.__applyFxColorPreset = function (name, mode, silent) {
    var m = activeLayer();
    if (!m) { if (typeof flash === 'function') flash('Select a layer'); return false; }
    var p = FP.findPreset(String(name || ''), getCustom());
    if (!p) { if (typeof flash === 'function') flash('Color preset not found'); return false; }
    var base = (window.__layerFxStackGet ? window.__layerFxStackGet(m) : (m.fxStack || []));
    var next = FP.applyPresetToStack(base, p, mode || 'replace');
    m.fxStack = next;
    if (window.__fxStackAfterEdit) window.__fxStackAfterEdit(m, true);
    else { if (window.__fxStackSyncFlat) window.__fxStackSyncFlat(m); if (window.__renderFilterStackUI) window.__renderFilterStackUI(); }
    if (typeof render === 'function') render();
    if (typeof markAllThumbs === 'function') markAllThumbs();
    if (typeof save === 'function') save();
    if (!silent && typeof flash === 'function') flash('Applied color/animation preset: ' + p.name);
    return true;
  };

  var sel = document.getElementById('fxColorPreset');
  if (sel) sel.onchange = function () {
    if (!sel.value) return;
    if (window.__procBlock && window.__procBlock()) return;
    window.__applyFxColorPreset(sel.value, 'replace', false);
  };

  var saveBtn = document.getElementById('fxColorPresetSave');
  if (saveBtn) saveBtn.onclick = function () {
    if (window.__procBlock && window.__procBlock()) return;
    var m = activeLayer();
    if (!m) return;
    var stack = (window.__layerFxStackGet ? window.__layerFxStackGet(m) : (m.fxStack || []));
    stack = FP.normalizeStack(stack).filter(function (it) { return it.on; });
    if (!stack.length) { if (typeof flash === 'function') flash('Add filters to the stack before saving a preset'); return; }
    var name = prompt('Save color/animation preset name:', (m.n || 'Layer') + ' Look');
    if (!name) return;
    name = String(name).trim().slice(0, 60);
    var cat = stack.some(function (it) { return it.type === 'mblur' || it.type === 'blur'; }) ? 'animation' : 'color';
    var p = FP.sanitizePreset({ name: name, category: cat, stack: stack }, 0);
    if (!p) { if (typeof flash === 'function') flash('Could not save preset'); return; }
    var arr = getCustom().slice();
    var idx = arr.findIndex(function (x) { return x.name === p.name; });
    if (idx >= 0) arr[idx] = p; else arr.push(p);
    window.__setFxColorPresets(arr);
    sel.value = name;
    if (typeof save === 'function') save();
    if (typeof flash === 'function') flash('Saved color/animation preset: ' + name);
  };

  var delBtn = document.getElementById('fxColorPresetDel');
  if (delBtn) delBtn.onclick = function () {
    if (window.__procBlock && window.__procBlock()) return;
    var name = sel ? sel.value : '';
    if (!name) { if (typeof flash === 'function') flash('Pick a color/animation preset to delete'); return; }
    var arr = getCustom().slice();
    var idx = arr.findIndex(function (x) { return x.name === name; });
    if (idx < 0) { if (typeof flash === 'function') flash('Built-in presets cannot be deleted'); return; }
    arr.splice(idx, 1);
    window.__setFxColorPresets(arr);
    if (sel) sel.value = '';
    if (typeof save === 'function') save();
    if (typeof flash === 'function') flash('Deleted color/animation preset: ' + name);
  };

  var expBtn = document.getElementById('fxColorPresetExport');
  if (expBtn) expBtn.onclick = function () {
    var data = FP.exportLibrary(getCustom());
    if (!data.presets.length) { if (typeof flash === 'function') flash('No color presets to export'); return; }
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'flipbook-color-presets.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    if (typeof flash === 'function') flash('Color/animation presets exported (' + data.presets.length + ')');
  };

  var impBtn = document.getElementById('fxColorPresetImport');
  var impFile = document.getElementById('fxColorPresetFile');
  if (impBtn && impFile) impBtn.onclick = function () { impFile.click(); };
  if (impFile) impFile.addEventListener('change', async function (e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      var raw = JSON.parse(await f.text());
      var res = FP.importLibrary(raw, getCustom());
      if (!res.count) { if (typeof flash === 'function') flash('No valid color presets in file'); return; }
      window.__setFxColorPresets(res.library);
      if (typeof save === 'function') save();
      if (typeof flash === 'function') flash('Color/animation presets imported: ' + res.count);
    } catch (err) {
      console.error(err);
      if (typeof flash === 'function') flash('Color preset import failed');
    }
  });

  window.__fxColorPresetsImportRaw = function (raw) {
    var res = FP.importLibrary(raw, getCustom());
    if (res.count) window.__setFxColorPresets(res.library);
    return res;
  };

  renderColorPresetSelect();
})();
