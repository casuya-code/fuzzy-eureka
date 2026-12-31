/* Export extras (Queue item 50 pass 1):
   - Animated GIF89a encoder (pure JS, adaptive palette, optional 1-bit alpha, hold timing)
   - Animated PNG (APNG) assembler (alpha-capable, from PNG frames + hold timing)
   - Spritesheet / PNG sequence companion metadata JSON
   - Basic Lottie JSON export (vector shapes as Lottie shape layers, everything else
     rasterized per frame as embedded image assets with hold-accurate ip/op)
   Pure parts work in Node (module.exports) and the browser (window.AvaExportExtras). */
(function (root) {
  'use strict';
  var VERSION = 1;
  var META_FORMAT = 'flipbook-media-meta/1';
  var LOTTIE_FORMAT = 'flipbook-lottie/1';

  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function clamp01(v) { return clamp(num(v, 0), 0, 1); }
  function isArr(v) { return Array.isArray(v); }

  /* ---------------- color helpers ---------------- */
  function parseColor(color) {
    if (typeof color !== 'string') return { r: 0, g: 0, b: 0, a: 1 };
    var s = color.trim().toLowerCase();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
    if (m) {
      var h = m[1];
      if (h.length === 3 || h.length === 4) {
        return {
          r: parseInt(h[0] + h[0], 16) / 255,
          g: parseInt(h[1] + h[1], 16) / 255,
          b: parseInt(h[2] + h[2], 16) / 255,
          a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1
        };
      }
      return {
        r: parseInt(h.slice(0, 2), 16) / 255,
        g: parseInt(h.slice(2, 4), 16) / 255,
        b: parseInt(h.slice(4, 6), 16) / 255,
        a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
      };
    }
    var r = /^rgba?\(([^)]+)\)$/.exec(s);
    if (r) {
      var p = r[1].split(',').map(function (x) { return parseFloat(x); });
      if (p.length >= 3) {
        return {
          r: clamp01((p[0] || 0) / 255),
          g: clamp01((p[1] || 0) / 255),
          b: clamp01((p[2] || 0) / 255),
          a: p.length > 3 ? clamp01(p[3]) : 1
        };
      }
    }
    return { r: 0, g: 0, b: 0, a: 1 };
  }

  function normalizeFill(fill) {
    if (fill == null || fill === '' || fill === 'none') return null;
    if (typeof fill === 'string') return { type: 'solid', color: fill };
    if (typeof fill !== 'object') return null;
    var type = String(fill.type || '').toLowerCase();
    if (!type || type === 'solid') {
      var c = fill.color || fill.c;
      return c ? { type: 'solid', color: String(c) } : null;
    }
    var stops = [];
    if (isArr(fill.stops) && fill.stops.length) {
      stops = fill.stops.map(function (st, i) {
        var o = st && st.o != null ? st.o : (st && st.offset != null ? st.offset : (fill.stops.length > 1 ? i / (fill.stops.length - 1) : 0));
        var a = st && st.a != null ? st.a : (st && st.opacity != null ? st.opacity : 1);
        return { o: clamp01(o), c: String((st && (st.c || st.color)) || '#000000'), a: clamp01(a) };
      }).sort(function (a, b) { return a.o - b.o; });
    } else {
      stops = [{ o: 0, c: fill.colorA || fill.c1 || '#3e9fe8', a: 1 }, { o: 1, c: fill.colorB || fill.c2 || fill.colorA || '#6e56cf', a: 1 }];
    }
    if (type === 'linear') {
      return { type: 'linear', x0: num(fill.x0, 0), y0: num(fill.y0, 0), x1: num(fill.x1, 1), y1: num(fill.y1, 0), stops: stops };
    }
    if (type === 'radial') {
      return {
        type: 'radial', cx: num(fill.cx, 0), cy: num(fill.cy, 0),
        r0: Math.max(0, num(fill.r0, 0)), r1: Math.max(0.001, num(fill.r1, 1)), stops: stops
      };
    }
    return null;
  }

  /* ---------------- GIF encoder ---------------- */
  function medianCut(entries, maxColors) {
    var boxes = [entries];
    while (boxes.length < maxColors) {
      var best = -1, bestScore = -1, bestRange = 0;
      for (var bi = 0; bi < boxes.length; bi++) {
        var b = boxes[bi];
        if (b.length < 2) continue;
        var rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0, total = 0;
        for (var k = 0; k < b.length; k++) {
          var e = b[k];
          if (e.r < rMin) rMin = e.r; if (e.r > rMax) rMax = e.r;
          if (e.g < gMin) gMin = e.g; if (e.g > gMax) gMax = e.g;
          if (e.b < bMin) bMin = e.b; if (e.b > bMax) bMax = e.b;
          total += e.n;
        }
        var dr = rMax - rMin, dg = gMax - gMin, db = bMax - bMin;
        var range = Math.max(dr, dg, db);
        if (range <= 0) continue;
        // Prefer boxes with large visual range and large population.
        var score = range * Math.sqrt(total + 1);
        if (score > bestScore) { bestScore = score; best = bi; bestRange = range; }
      }
      if (best < 0) break;
      var box = boxes[best];
      var minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
      for (var i = 0; i < box.length; i++) {
        var q = box[i];
        if (q.r < minR) minR = q.r; if (q.r > maxR) maxR = q.r;
        if (q.g < minG) minG = q.g; if (q.g > maxG) maxG = q.g;
        if (q.b < minB) minB = q.b; if (q.b > maxB) maxB = q.b;
      }
      var rr = maxR - minR, gg = maxG - minG, bb = maxB - minB;
      var ch = (rr >= gg && rr >= bb) ? 'r' : (gg >= bb ? 'g' : 'b');
      box.sort(function (a, c) { return a[ch] - c[ch]; });
      var sum = 0, totalN = 0;
      for (var t = 0; t < box.length; t++) totalN += box[t].n;
      var cut = 1, acc = 0;
      for (var j = 0; j < box.length - 1; j++) {
        acc += box[j].n;
        if (acc >= totalN / 2) { cut = j + 1; break; }
        cut = j + 2;
      }
      if (cut <= 0) cut = 1;
      if (cut >= box.length) cut = box.length - 1;
      boxes.splice(best, 1, box.slice(0, cut), box.slice(cut));
      void bestRange;
    }
    var out = [];
    for (var x = 0; x < boxes.length; x++) {
      var list = boxes[x], wr = 0, wg = 0, wb = 0, wn = 0;
      for (var y = 0; y < list.length; y++) {
        var it = list[y];
        wr += it.r * it.n; wg += it.g * it.n; wb += it.b * it.n; wn += it.n;
      }
      if (!wn) continue;
      out.push({ r: Math.round(wr / wn), g: Math.round(wg / wn), b: Math.round(wb / wn) });
    }
    return out.length ? out : [{ r: 0, g: 0, b: 0 }];
  }

  /* Build a single palette shared by all frames (global palette mode). */
  function buildGlobalPalette(frames, opts) {
    opts = opts || {};
    var transparent = !!opts.transparent;
    var alphaThreshold = num(opts.alphaThreshold, 128);
    var maxColors = clamp(Math.floor(num(opts.maxColors, 256)), 2, 256);
    var limit = transparent ? Math.min(255, maxColors) : maxColors;
    var hist = new Map();
    var totalPx = 0;
    if (isArr(frames)) for (var fi = 0; fi < frames.length; fi++) {
      var fr = frames[fi]; var d = fr && (fr.data || fr.rgba); if (d) totalPx += Math.floor(d.length / 4);
    }
    var step = Math.max(1, Math.ceil(totalPx / Math.max(4096, num(opts.maxSamples, 200000))));
    var count = 0;
    for (var f2 = 0; f2 < (isArr(frames) ? frames.length : 0); f2++) {
      var frm = frames[f2]; var data = frm && (frm.data || frm.rgba); if (!data) continue;
      for (var i = 0; i < data.length; i += 4) {
        if ((count++ % step) !== 0) continue;
        if (transparent && data[i + 3] < alphaThreshold) continue;
        var key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
        hist.set(key, (hist.get(key) || 0) + 1);
      }
    }
    var entries = [];
    hist.forEach(function (n, key) {
      entries.push({ r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, n: n });
    });
    var paletteEntries;
    if (!entries.length) paletteEntries = [{ r: 0, g: 0, b: 0 }];
    else if (entries.length <= limit) paletteEntries = entries.map(function (e) { return { r: e.r, g: e.g, b: e.b }; });
    else paletteEntries = medianCut(entries, limit);
    if (!paletteEntries.length) paletteEntries = [{ r: 0, g: 0, b: 0 }];
    if (paletteEntries.length > limit) paletteEntries = paletteEntries.slice(0, limit);
    return paletteEntries.map(function (e) { return [e.r, e.g, e.b]; });
  }

  /* Quantize one RGBA frame to an indexed palette.
     opts: { transparent:boolean, maxColors:number (<=256), alphaThreshold:number, dither:boolean, width:number, height:number, palette?:[[r,g,b]] } */
  function quantizeFrame(rgba, opts) {
    opts = opts || {};
    var transparent = !!opts.transparent;
    var alphaThreshold = num(opts.alphaThreshold, 128);
    var maxColors = clamp(Math.floor(num(opts.maxColors, 256)), 2, 256);
    var limit = transparent ? Math.min(255, maxColors) : maxColors;
    var paletteEntries;
    if (isArr(opts.palette) && opts.palette.length) {
      paletteEntries = opts.palette.map(function (e) {
        if (isArr(e)) return { r: clamp(Math.round(+e[0] || 0), 0, 255), g: clamp(Math.round(+e[1] || 0), 0, 255), b: clamp(Math.round(+e[2] || 0), 0, 255) };
        return { r: clamp(Math.round(+e.r || 0), 0, 255), g: clamp(Math.round(+e.g || 0), 0, 255), b: clamp(Math.round(+e.b || 0), 0, 255) };
      }).slice(0, limit);
    } else {
      var hist = new Map();
      var hasTransparent = false;
      for (var i = 0; i < rgba.length; i += 4) {
        var a = rgba[i + 3];
        if (transparent && a < alphaThreshold) { hasTransparent = true; continue; }
        var key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
        hist.set(key, (hist.get(key) || 0) + 1);
      }
      var entries = [];
      hist.forEach(function (n, key) {
        entries.push({ r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, n: n });
      });
      if (!entries.length) {
        paletteEntries = [{ r: 0, g: 0, b: 0 }];
      } else if (entries.length <= limit) {
        paletteEntries = entries.map(function (e) { return { r: e.r, g: e.g, b: e.b }; });
      } else {
        paletteEntries = medianCut(entries, limit);
      }
    }
    if (!paletteEntries.length) paletteEntries = [{ r: 0, g: 0, b: 0 }];
    if (paletteEntries.length > limit) paletteEntries = paletteEntries.slice(0, limit);
    var palette = paletteEntries.map(function (e) { return [e.r, e.g, e.b]; });
    var transparentIndex = transparent ? palette.length : -1;
    var totalEntries = palette.length + (transparent ? 1 : 0);
    if (totalEntries < 2) totalEntries = 2;
    var tableBits = 1;
    while ((1 << tableBits) < totalEntries && tableBits < 8) tableBits++;
    var tableSize = 1 << tableBits;
    if (palette.length > tableSize - (transparent ? 1 : 0)) palette = palette.slice(0, tableSize - (transparent ? 1 : 0));
    if (transparent) {
      // Always reserve the transparent slot so every frame can flag 1-bit transparency.
      transparentIndex = palette.length;
      palette = palette.slice();
      palette[transparentIndex] = [0, 0, 0];
    }

    var exact = new Map();
    for (var p = 0; p < palette.length; p++) {
      exact.set((palette[p][0] << 16) | (palette[p][1] << 8) | palette[p][2], p);
    }
    function nearest(r, g, b) {
      var ck = (r << 16) | (g << 8) | b;
      var hit = exact.get(ck);
      if (hit !== undefined) return hit;
      var bestD = Infinity, bestI = 0;
      for (var q = 0; q < palette.length; q++) {
        if (transparent && q === transparentIndex) continue;
        var dr = r - palette[q][0], dg = g - palette[q][1], db = b - palette[q][2];
        var d = dr * dr + dg * dg + db * db;
        if (d < bestD) { bestD = d; bestI = q; }
      }
      return bestI;
    }
    var width = Math.max(1, Math.floor(num(opts.width, 0)));
    var height = Math.max(1, Math.floor(num(opts.height, 0)));
    var dither = !!opts.dither && width > 0 && height > 0;
    var indices = new Uint8Array(rgba.length / 4);
    if (dither) {
      // Floyd-Steinberg error diffusion in a small work buffer (improves 256-color look).
      var work = new Int16Array(rgba.length);
      for (var wi = 0; wi < rgba.length; wi++) work[wi] = rgba[wi];
      for (var y = 0; y < height; y++) {
        for (var x = 0; x < width; x++) {
          var off = (y * width + x);
          var k = off * 4;
          var al = work[k + 3];
          if (transparent && al < alphaThreshold) { indices[off] = transparentIndex; continue; }
          var rr = clamp(Math.round(work[k]), 0, 255);
          var gg = clamp(Math.round(work[k + 1]), 0, 255);
          var bb = clamp(Math.round(work[k + 2]), 0, 255);
          var pi = nearest(rr, gg, bb);
          indices[off] = pi;
          var pr = palette[pi][0], pg = palette[pi][1], pb = palette[pi][2];
          var er = rr - pr, eg = gg - pg, eb = bb - pb;
          function spread(nx, ny, factor) {
            if (nx < 0 || nx >= width || ny < 0 || ny >= height) return;
            var ni = (ny * width + nx) * 4;
            work[ni] = clamp(Math.round(work[ni] + er * factor), -64, 319);
            work[ni + 1] = clamp(Math.round(work[ni + 1] + eg * factor), -64, 319);
            work[ni + 2] = clamp(Math.round(work[ni + 2] + eb * factor), -64, 319);
          }
          spread(x + 1, y, 7 / 16);
          spread(x - 1, y + 1, 3 / 16);
          spread(x, y + 1, 5 / 16);
          spread(x + 1, y + 1, 1 / 16);
        }
      }
    } else {
      var cache = new Map();
      var o = 0;
      for (var k2 = 0; k2 < rgba.length; k2 += 4, o++) {
        var al2 = rgba[k2 + 3];
        if (transparent && al2 < alphaThreshold) { indices[o] = transparentIndex; continue; }
        var r2 = rgba[k2], g2 = rgba[k2 + 1], b2 = rgba[k2 + 2];
        var coarse = ((r2 >> 2) << 12) | ((g2 >> 2) << 6) | (b2 >> 2);
        var cv = cache.get(coarse);
        if (cv === undefined) { cv = nearest(r2, g2, b2); cache.set(coarse, cv); }
        indices[o] = cv;
      }
    }
    return { palette: palette, indices: indices, transparentIndex: transparent ? transparentIndex : -1, tableBits: tableBits, tableSize: tableSize };
  }

  function lzwEncode(indices, minCodeSize) {
    var clearCode = 1 << minCodeSize;
    var eoiCode = clearCode + 1;
    var codeSize = minCodeSize + 1;
    var nextCode = eoiCode + 1;
    var dict = new Map();
    var bytes = [];
    var cur = 0, curBits = 0;
    function write(code, size) {
      cur |= (code & ((1 << size) - 1)) << curBits;
      curBits += size;
      while (curBits >= 8) {
        bytes.push(cur & 255);
        cur >>>= 8;
        curBits -= 8;
      }
    }
    function flush() {
      if (curBits > 0) { bytes.push(cur & 255); cur = 0; curBits = 0; }
    }
    write(clearCode, codeSize);
    if (!indices.length) { write(eoiCode, codeSize); flush(); return bytes; }
    var prefix = indices[0];
    for (var i = 1; i < indices.length; i++) {
      var ch = indices[i];
      var key = (prefix << 8) | ch;
      var found = dict.get(key);
      if (found !== undefined) { prefix = found; continue; }
      write(prefix, codeSize);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        write(clearCode, codeSize);
        dict.clear();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = ch;
    }
    write(prefix, codeSize);
    write(eoiCode, codeSize);
    flush();
    return bytes;
  }

  function writeLE16(arr, v) { arr.push(v & 255, (v >> 8) & 255); }
  function writeLE32(bytes, v) { bytes.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255); }

  /* encodeGIF(frames, opts)
     frames: [{ data: Uint8Array|Uint8ClampedArray|number[] (RGBA), hold?:number, delayMs?:number, label?:string }]
     opts: { width, height, fps=12, delayMs, transparent=false, loop=0, maxColors=256, dither=true } */
  function encodeGIF(frames, opts) {
    opts = opts || {};
    if (!isArr(frames) || !frames.length) throw new Error('encodeGIF: no frames');
    var first = frames[0];
    var width = Math.floor(num(opts.width, first.width));
    var height = Math.floor(num(opts.height, first.height));
    if (!(width > 0 && height > 0)) throw new Error('encodeGIF: invalid width/height');
    var fps = Math.max(1, num(opts.fps, 12));
    var transparent = !!opts.transparent;
    var loop = Math.max(0, Math.floor(num(opts.loop, 0)));
    var maxColors = clamp(Math.floor(num(opts.maxColors, 256)), 2, 256);
    var dither = opts.dither !== false; // default on for better 256-color quality
    var paletteMode = opts.paletteMode === 'global' ? 'global' : 'per-frame';
    var globalPalette = null;
    if (paletteMode === 'global') {
      globalPalette = buildGlobalPalette(frames, { transparent: transparent, maxColors: maxColors, alphaThreshold: 128 });
    }
    var quantized = [];
    var palettes = [];
    for (var f = 0; f < frames.length; f++) {
      var fr = frames[f];
      var data = fr && (fr.data || fr.rgba);
      if (!data || data.length < width * height * 4) throw new Error('encodeGIF: frame ' + f + ' size mismatch');
      var q = quantizeFrame(data, { transparent: transparent, maxColors: maxColors, dither: dither, width: width, height: height, palette: globalPalette });
      quantized.push(q);
      palettes.push(q.palette);
    }
    var gct = palettes[0];
    var gctBits = quantized[0].tableBits;
    var out = [];
    var head = [71, 73, 70, 56, 57, 97]; // GIF89a
    for (var h = 0; h < head.length; h++) out.push(head[h]);
    writeLE16(out, width); writeLE16(out, height);
    out.push(0x80 | 0x70 | (gctBits - 1)); // GCT present, 8-bit color resolution, GCT size
    out.push(0); out.push(0);
    var gctSize = 1 << gctBits;
    for (var gi = 0; gi < gctSize; gi++) {
      var gc = gct[gi] || [0, 0, 0];
      out.push(gc[0] & 255, gc[1] & 255, gc[2] & 255);
    }
    if (loop >= 0) {
      // Netscape looping extension (loop 0 = forever).
      out.push(0x21, 0xFF, 0x0B);
      var ns = 'NETSCAPE2.0';
      for (var ni = 0; ni < ns.length; ni++) out.push(ns.charCodeAt(ni));
      out.push(0x03, 0x01);
      writeLE16(out, loop);
      out.push(0x00);
    }
    // Accumulate delay remainder so total centiseconds match intended duration (GIF is 10ms units).
    var csErr = 0;
    for (var fi = 0; fi < frames.length; fi++) {
      var frm = frames[fi];
      var qz = quantized[fi];
      var delayMs;
      if (frm.delayMs != null) delayMs = Math.max(0, num(frm.delayMs, 0));
      else if (opts.delayMs != null) delayMs = Math.max(0, num(opts.delayMs, 0));
      else delayMs = Math.max(1, num(frm.hold, 1)) / fps * 1000;
      var idealCs = delayMs / 10 + csErr;
      var delayCs = Math.max(2, Math.round(idealCs));
      csErr = idealCs - delayCs;
      var dispose = qz.transparentIndex >= 0 ? 2 : 1;
      var packedGce = (dispose << 2) | (qz.transparentIndex >= 0 ? 1 : 0);
      out.push(0x21, 0xF9, 0x04, packedGce);
      writeLE16(out, Math.min(65535, delayCs));
      out.push(qz.transparentIndex >= 0 ? qz.transparentIndex : 0);
      out.push(0x00);
      // Image descriptor
      out.push(0x2C);
      writeLE16(out, 0); writeLE16(out, 0);
      writeLE16(out, width); writeLE16(out, height);
      out.push(0x80 | (qz.tableBits - 1)); // local color table, no interlace
      var tSize = 1 << qz.tableBits;
      for (var ti = 0; ti < tSize; ti++) {
        var tc = qz.palette[ti] || [0, 0, 0];
        out.push(tc[0] & 255, tc[1] & 255, tc[2] & 255);
      }
      var minCodeSize = Math.max(2, qz.tableBits);
      out.push(minCodeSize);
      var lzw = lzwEncode(qz.indices, minCodeSize);
      for (var off = 0; off < lzw.length; off += 255) {
        var block = lzw.slice(off, off + 255);
        out.push(block.length);
        for (var bi = 0; bi < block.length; bi++) out.push(block[bi]);
      }
      out.push(0x00);
    }
    out.push(0x3B);
    return new Uint8Array(out);
  }

  /* ---------------- APNG assembler ---------------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function be32(bytes, off) { return ((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) >>> 0; }
  function writeBE32(arr, v) { arr.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); }
  function pngChunk(type, data) {
    var typeBytes = [];
    for (var i = 0; i < 4; i++) typeBytes.push(type.charCodeAt(i));
    var len = data ? data.length : 0;
    var out = [];
    writeBE32(out, len);
    for (var t = 0; t < 4; t++) out.push(typeBytes[t]);
    if (data) for (var d = 0; d < data.length; d++) out.push(data[d]);
    var crcInput = new Uint8Array(4 + len);
    crcInput.set(typeBytes, 0);
    if (data) crcInput.set(data, 4);
    writeBE32(out, crc32(crcInput));
    return out;
  }
  function parsePNG(u8) {
    if (!u8 || u8.length < 8) throw new Error('Invalid PNG data');
    var sig = [137, 80, 78, 71, 13, 10, 26, 10];
    for (var i = 0; i < 8; i++) if (u8[i] !== sig[i]) throw new Error('Invalid PNG signature');
    var chunks = [];
    var off = 8;
    while (off + 8 <= u8.length) {
      var len = be32(u8, off);
      var type = String.fromCharCode(u8[off + 4], u8[off + 5], u8[off + 6], u8[off + 7]);
      var data = u8.subarray(off + 8, off + 8 + len);
      chunks.push({ type: type, data: data });
      off += 12 + len;
      if (type === 'IEND') break;
    }
    return chunks;
  }
  /* buildAPNG(frames, opts)
     frames: [{ data: Uint8Array (PNG bytes), hold?:number, delayNum?:number, delayDen?:number }]
     opts: { fps=12, loops=0 } */
  function buildAPNG(frames, opts) {
    opts = opts || {};
    if (!isArr(frames) || !frames.length) throw new Error('buildAPNG: no frames');
    var fps = Math.max(1, Math.round(num(opts.fps, 12)));
    var loops = Math.max(0, Math.floor(num(opts.loops, 0)));
    var parsed = [];
    var width = 0, height = 0;
    for (var i = 0; i < frames.length; i++) {
      var fr = frames[i];
      var raw = fr && (fr.data || fr.png);
      var chunks = parsePNG(raw);
      var ihdr = null;
      var hasIdat = false;
      for (var c = 0; c < chunks.length; c++) {
        if (chunks[c].type === 'IHDR') ihdr = chunks[c].data;
        if (chunks[c].type === 'IDAT') hasIdat = true;
      }
      if (!ihdr || ihdr.length < 8 || !hasIdat) throw new Error('buildAPNG: invalid PNG frame ' + i);
      var w = be32(ihdr, 0), h = be32(ihdr, 4);
      if (!width) { width = w; height = h; }
      else if (w !== width || h !== height) throw new Error('buildAPNG: frame size mismatch at ' + i);
      parsed.push({ chunks: chunks, ihdr: ihdr });
    }
    var out = [137, 80, 78, 71, 13, 10, 26, 10];
    function push(arr) { for (var k = 0; k < arr.length; k++) out.push(arr[k]); }
    push(pngChunk('IHDR', parsed[0].ihdr));
    var actl = [];
    writeBE32(actl, frames.length);
    writeBE32(actl, loops);
    push(pngChunk('acTL', actl));
    // Keep harmless ancillary chunks from the first frame before IDAT.
    var first = parsed[0].chunks;
    for (var fi = 0; fi < first.length; fi++) {
      var ty = first[fi].type;
      if (ty === 'IHDR' || ty === 'IDAT' || ty === 'IEND' || ty === 'acTL' || ty === 'fcTL' || ty === 'fdAT') continue;
      // Only copy chunks that appear before the first IDAT.
      if (ty === 'IDAT') break;
      push(pngChunk(ty, first[fi].data));
    }
    var seq = 0;
    function fctl(frameIndex) {
      var fr = frames[frameIndex];
      var dn, dd;
      if (fr && fr.delayNum != null && fr.delayDen != null && +fr.delayDen > 0) {
        dn = Math.max(0, Math.round(+fr.delayNum));
        dd = Math.max(1, Math.round(+fr.delayDen));
      } else {
        dd = fps;
        dn = Math.max(1, Math.round(num(fr && fr.hold, 1)));
      }
      var data = [];
      writeBE32(data, width); writeBE32(data, height);
      writeBE32(data, 0); writeBE32(data, 0);
      data.push((dn >> 8) & 255, dn & 255, (dd >> 8) & 255, dd & 255);
      data.push(0); // dispose: none
      data.push(0); // blend: source
      // insert sequence number at start of chunk data (after length+type)
      var chunkData = []; writeBE32(chunkData, seq++);
      for (var q = 0; q < data.length; q++) chunkData.push(data[q]);
      return pngChunk('fcTL', chunkData);
    }
    for (var f = 0; f < parsed.length; f++) {
      push(fctl(f));
      var chunks = parsed[f].chunks;
      for (var ci = 0; ci < chunks.length; ci++) {
        var ch = chunks[ci];
        if (ch.type === 'IDAT') {
          if (f === 0) push(pngChunk('IDAT', ch.data));
          else {
            var fdata = [];
            writeBE32(fdata, seq++);
            for (var di = 0; di < ch.data.length; di++) fdata.push(ch.data[di]);
            push(pngChunk('fdAT', fdata));
          }
        } else if (f === 0 && ch.type !== 'IHDR' && ch.type !== 'IEND' && ch.type !== 'acTL' && ch.type !== 'fcTL' && ch.type !== 'fdAT') {
          // skip; ancillary pre-IDAT chunks were already copied above
        }
      }
    }
    push(pngChunk('IEND', []));
    return new Uint8Array(out);
  }

  /* ---------------- companion metadata JSON ---------------- */
  function frameMetaEntries(frames, fps, start, extra) {
    var f = Math.max(1, num(fps, 12));
    var a = Math.max(0, Math.floor(num(start, 0)));
    var out = [];
    if (!isArr(frames)) return out;
    for (var i = 0; i < frames.length; i++) {
      var fr = frames[i] || {};
      var hold = Math.max(1, Math.round(num(fr.hold != null ? fr.hold : fr.h, 1)));
      var e = {
        index: i,
        sourceFrame: a + i,
        hold: hold,
        durationMs: Math.round((hold / f) * 1000)
      };
      if (fr.label != null && fr.label !== '') e.label = String(fr.label);
      if (fr.comment != null && fr.comment !== '') e.comment = String(fr.comment);
      if (extra) extra(e, i, fr);
      out.push(e);
    }
    return out;
  }

  /* buildSpritesheetMeta(opts)
     opts: { sceneName, imageName, width, height, cols, rows, frameStart,
             frames:[{hold,label,comment}], fps, alpha } */
  function buildSpritesheetMeta(opts) {
    opts = opts || {};
    var width = Math.floor(num(opts.width, 0)), height = Math.floor(num(opts.height, 0));
    var cols = Math.max(1, Math.floor(num(opts.cols, 1)));
    var rows = Math.max(1, Math.floor(num(opts.rows, 1)));
    var fps = Math.max(1, num(opts.fps, 12));
    var frames = frameMetaEntries(opts.frames, fps, num(opts.frameStart, 0), function (e, i) {
      var col = i % cols, row = Math.floor(i / cols);
      e.x = col * width; e.y = row * height; e.w = width; e.h = height;
    });
    return {
      format: META_FORMAT,
      kind: 'spritesheet',
      generator: 'Flipbook Studio',
      version: 1,
      scene: opts.sceneName == null ? '' : String(opts.sceneName),
      image: opts.imageName == null ? '' : String(opts.imageName),
      sheetSize: { w: width * cols, h: height * rows },
      frameSize: { w: width, h: height },
      grid: { cols: cols, rows: rows, count: frames.length },
      frameStart: Math.max(0, Math.floor(num(opts.frameStart, 0))),
      fps: fps,
      alpha: !!opts.alpha,
      frames: frames
    };
  }

  /* buildSequenceMeta(opts)
     opts: { sceneName, width, height, fps, alpha, frameStart, frames:[...], files:[...], pattern }
     When alpha is true, includes a videoHints block describing an alpha video path
     (transparent PNG sequence + ffmpeg yuva420p WebM / ProRes 4444 commands). */
  function buildSequenceMeta(opts) {
    opts = opts || {};
    var width = Math.floor(num(opts.width, 0)), height = Math.floor(num(opts.height, 0));
    var fps = Math.max(1, num(opts.fps, 12));
    var start = Math.max(0, Math.floor(num(opts.frameStart, 0)));
    var pad = Math.max(3, Math.floor(num(opts.pad, 3)));
    var files = isArr(opts.files) ? opts.files : null;
    var frames = frameMetaEntries(opts.frames, fps, start, function (e, i) {
      if (files && files[i]) e.file = String(files[i]);
    });
    var pattern = opts.pattern || ('frame_%0' + pad + 'd.png');
    var out = {
      format: META_FORMAT,
      kind: 'png-sequence',
      generator: 'Flipbook Studio',
      version: 1,
      scene: opts.sceneName == null ? '' : String(opts.sceneName),
      width: width,
      height: height,
      fps: fps,
      alpha: !!opts.alpha,
      frameStart: start,
      frameCount: frames.length,
      pattern: pattern,
      frames: frames
    };
    if (opts.alpha) {
      out.videoHints = {
        note: 'Transparent PNG sequence -> alpha video. Browser MP4/WebM recording exports are opaque; encode this sequence externally for alpha.',
        ffmpegWebmAlpha: 'ffmpeg -framerate ' + fps + ' -start_number ' + start + ' -i ' + pattern + ' -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 30 out-alpha.webm',
        ffmpegProRes4444: 'ffmpeg -framerate ' + fps + ' -start_number ' + start + ' -i ' + pattern + ' -c:v prores_ks -profile:v 4 -pix_fmt yuva444p10le out-alpha.mov'
      };
    }
    return out;
  }

  /* ---------------- Lottie export (basic) ---------------- */
  function handleIn(n, prev) {
    if (!n) return { x: 0, y: 0 };
    if (n[7] === 'corner') return { x: 0, y: 0 };
    if (n.length > 4 && (n[3] || n[4])) return { x: +n[3] || 0, y: +n[4] || 0 };
    var p = prev || n;
    return { x: -(p[0] - n[0]) / 6, y: -(p[1] - n[1]) / 6 };
  }
  function handleOut(n, next) {
    if (!n) return { x: 0, y: 0 };
    if (n[7] === 'corner') return { x: 0, y: 0 };
    if (n.length > 6 && (n[5] || n[6])) return { x: +n[5] || 0, y: +n[6] || 0 };
    var q = next || n;
    return { x: (q[0] - n[0]) / 6, y: (q[1] - n[1]) / 6 };
  }
  function applyMatrixPt(m, x, y) {
    if (!m) return [x, y];
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }
  function applyMatrixVec(m, x, y) {
    if (!m) return [x, y];
    return [m[0] * x + m[2] * y, m[1] * x + m[3] * y];
  }
  function lottiePathFromShape(shape, matrix) {
    var pts = (shape && isArr(shape.p)) ? shape.p : [];
    if (!pts.length) return null;
    var closed = !!shape.closed && pts.length > 2;
    var v = [], iArr = [], oArr = [];
    for (var k = 0; k < pts.length; k++) {
      var n = pts[k];
      var prev = k > 0 ? pts[k - 1] : (closed ? pts[pts.length - 1] : n);
      var next = k < pts.length - 1 ? pts[k + 1] : (closed ? pts[0] : n);
      var vp = applyMatrixPt(matrix, +n[0], +n[1]);
      var hi = handleIn(n, prev), ho = handleOut(n, next);
      var hip = applyMatrixVec(matrix, hi.x, hi.y);
      var hop = applyMatrixVec(matrix, ho.x, ho.y);
      v.push([round3(vp[0]), round3(vp[1])]);
      iArr.push([round3(hip[0]), round3(hip[1])]);
      oArr.push([round3(hop[0]), round3(hop[1])]);
    }
    return { i: iArr, o: oArr, v: v, c: closed };
  }
  function round3(n) { var r = Math.round(n * 1000) / 1000; return r === 0 ? 0 : r; }
  function lottieColorFill(item, opacityPct) {
    return { a: 0, k: [round3(item.r), round3(item.g), round3(item.b), round3(item.a == null ? 1 : item.a)] };
  }
  function shapeToLottieItems(shape, matrix) {
    var path = lottiePathFromShape(shape, matrix);
    if (!path) return [];
    var items = [];
    var idx = 0;
    items.push({ ty: 'sh', nm: 'Path', ind: idx++, ks: { a: 0, k: path }, mn: 'ADBE Vector Shape - Group' });
    // Holes: export as extra paths in the same group and use even-odd fill rule.
    var holes = (shape && isArr(shape.holes)) ? shape.holes : [];
    for (var hi = 0; hi < holes.length; hi++) {
      var ring = holes[hi]; if (!isArr(ring) || ring.length < 3) continue;
      var hv=[], hii=[], ho=[];
      for (var hk = 0; hk < ring.length; hk++) { var hp = applyMatrixPt(matrix, +ring[hk][0], +ring[hk][1]); hv.push([round3(hp[0]), round3(hp[1])]); hii.push([0,0]); ho.push([0,0]); }
      items.push({ ty:'sh', nm:'Hole '+(hi+1), ind:idx++, ks:{a:0,k:{i:hii,o:ho,v:hv,c:true}}, mn:'ADBE Vector Shape - Group' });
    }
    var fillRule = holes.length ? 2 : 1; // 2 = even-odd
    var fill = normalizeFill(shape.fill);
    var fillA = clamp01(shape.fillA == null ? 1 : shape.fillA);
    if (fill && path.v.length > 1) {
      if (fill.type === 'solid') {
        var col = parseColor(fill.color);
        items.push({
          ty: 'fl', nm: 'Fill', mn: 'ADBE Vector Graphic - Fill', ind: idx++, bm: 0, r: fillRule,
          c: lottieColorFill(col, 100), o: { a: 0, k: round3(fillA * col.a * 100) }
        });
      } else {
        var grad = fill.stops || [];
        var gk = [];
        for (var g = 0; g < grad.length; g++) {
          var gc = parseColor(grad[g].c);
          gk.push(round3(clamp01(grad[g].o)), round3(gc.r), round3(gc.g), round3(gc.b), round3((grad[g].a == null ? 1 : grad[g].a) * gc.a));
        }
        var p0, p1;
        if (fill.type === 'linear') {
          p0 = applyMatrixPt(matrix, +fill.x0, +fill.y0);
          p1 = applyMatrixPt(matrix, +fill.x1, +fill.y1);
        } else {
          p0 = applyMatrixPt(matrix, +fill.cx, +fill.cy);
          var rad = Math.max(0.001, +fill.r1);
          var rx = applyMatrixPt(matrix, (+fill.cx) + rad, +fill.cy);
          p1 = rx;
        }
        items.push({
          ty: 'gf', nm: 'Gradient Fill', mn: 'ADBE Vector Graphic - G-Fill', ind: idx++, bm: 0, r: fillRule,
          t: fill.type === 'radial' ? 2 : 1,
          o: { a: 0, k: round3(fillA * 100) },
          g: { p: grad.length, k: { a: 0, k: gk } },
          s: { a: 0, k: [round3(p0[0]), round3(p0[1])] },
          e: { a: 0, k: [round3(p1[0]), round3(p1[1])] }
        });
      }
    }
    var hasStroke = (+shape.w || 0) > 0 && shape.c && shape.c !== 'none';
    if (hasStroke) {
      var sc = parseColor(shape.c);
      var cap = (['butt', 'round', 'square'].indexOf(shape.cap) >= 0) ? shape.cap : 'round';
      var join = (['miter', 'round', 'bevel'].indexOf(shape.join) >= 0) ? shape.join : 'round';
      var lc = cap === 'butt' ? 1 : (cap === 'square' ? 3 : 2);
      var lj = join === 'miter' ? 1 : (join === 'bevel' ? 3 : 2);
      // Variable-width approximation: emit per-segment strokes when widths profile exists.
      var widths = isArr(shape.widths) ? shape.widths : null;
      var hasVar = false;
      if(widths && widths.length===shape.p.length){ for(var wi=0;wi<widths.length;wi++){ if(Math.abs((+widths[wi]||1)-1)>0.01){ hasVar=true; break; } } }
      if(hasVar && shape.p.length>1){
        for(var si2=0; si2<shape.p.length-1; si2++){
          var a=shape.p[si2], b=shape.p[si2+1];
          var pa=applyMatrixPt(matrix,+a[0],+a[1]); var pb=applyMatrixPt(matrix,+b[0],+b[1]);
          var wseg = round3((+shape.w||1) * (((+widths[si2]||1) + (+widths[si2+1]||1))/2));
          var segPath={i:[[0,0],[0,0]], o:[[0,0],[0,0]], v:[[round3(pa[0]),round3(pa[1])],[round3(pb[0]),round3(pb[1])]], c:false};
          items.push({ty:'sh',nm:'WSeg '+si2,ind:idx++,ks:{a:0,k:segPath},mn:'ADBE Vector Shape - Group'});
          items.push({ty:'st',nm:'Stroke '+si2,mn:'ADBE Vector Graphic - Stroke',ind:idx++,bm:0,c:lottieColorFill(sc,100),o:{a:0,k:round3(clamp01(shape.sA==null?1:shape.sA)*sc.a*100)},w:{a:0,k:wseg},lc:lc,lj:lj,ml:4});
        }
      } else {
        items.push({
          ty: 'st', nm: 'Stroke', mn: 'ADBE Vector Graphic - Stroke', ind: idx++, bm: 0,
          c: lottieColorFill(sc, 100),
          o: { a: 0, k: round3(clamp01(shape.sA == null ? 1 : shape.sA) * sc.a * 100) },
          w: { a: 0, k: round3(+shape.w) }, lc: lc, lj: lj, ml: 4
        });
      }
    }
    items.push({
      ty: 'tr', nm: 'Transform', ind: idx++,
      p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] },
      r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 }
    });
    return [{ ty: 'gr', nm: shape.nm || shape.name || 'Shape', np: items.length - 1, it: items }];
  }

  /* ---------------- Lottie native easing / effect-stack helpers ---------------- */
  function lottieEaseSpec(ease, mode) {
    if (mode === 'hold') return { hold: true };
    if (mode === 'linear') return { x1: 0, y1: 0, x2: 1, y2: 1 };
    if (ease == null) return { x1: 0.333, y1: 0.333, x2: 0.667, y2: 0.667 };
    if (typeof ease === 'number') {
      if (ease === 3) return { hold: true };
      if (ease === 1) return { x1: 0.42, y1: 0, x2: 0.58, y2: 1 };
      if (ease === 2) return { x1: 0, y1: 0, x2: 0.58, y2: 1 };
      return { x1: 0, y1: 0, x2: 1, y2: 1 };
    }
    if (typeof ease === 'string') {
      var k = ease.toLowerCase();
      if (k === 'linear' || k === 'line') return { x1: 0, y1: 0, x2: 1, y2: 1 };
      if (k === 'easeinout' || k === 'inout' || k === 'smooth') return { x1: 0.42, y1: 0, x2: 0.58, y2: 1 };
      if (k === 'easeout' || k === 'out') return { x1: 0, y1: 0, x2: 0.58, y2: 1 };
      if (k === 'easein' || k === 'in') return { x1: 0.42, y1: 0, x2: 1, y2: 1 };
      if (k === 'step' || k === 'hold') return { hold: true };
      return { x1: 0, y1: 0, x2: 1, y2: 1 };
    }
    if (typeof ease === 'object') {
      if (isArr(ease.points) && ease.points.length === 4) {
        return { x1: +ease.points[0], y1: +ease.points[1], x2: +ease.points[2], y2: +ease.points[3] };
      }
      var p1x = +ease.p1x, p1y = +ease.p1y, p2x = +ease.p2x, p2y = +ease.p2y;
      if ([p1x, p1y, p2x, p2y].every(Number.isFinite)) return { x1: p1x, y1: p1y, x2: p2x, y2: p2y };
      if (ease.type === 'cubic-bezier') {
        return { x1: +ease.x1 || 0, y1: +ease.y1 || 0, x2: ease.x2 == null ? 1 : +ease.x2, y2: ease.y2 == null ? 1 : +ease.y2 };
      }
      if (ease.x1 != null || ease.y1 != null || ease.x2 != null || ease.y2 != null) {
        return { x1: +ease.x1 || 0, y1: +ease.y1 || 0, x2: ease.x2 == null ? 1 : +ease.x2, y2: ease.y2 == null ? 1 : +ease.y2 };
      }
    }
    return { x1: 0.333, y1: 0.333, x2: 0.667, y2: 0.667 };
  }
  function lottieKeyEaseFor(kf, prop) {
    if (!kf) return lottieEaseSpec(null, null);
    if (kf.propEase && typeof kf.propEase === 'object' && kf.propEase[prop] != null) {
      return lottieEaseSpec(kf.propEase[prop], kf.mode === 'hold' ? 'hold' : (kf.mode === 'linear' ? 'linear' : null));
    }
    return lottieEaseSpec(kf.ease, kf.mode || null);
  }
  function padEaseArr(v, dims) {
    var out = [], n = Math.max(1, dims | 0);
    for (var i = 0; i < n; i++) out.push(v);
    return out;
  }
  /* entries: [{t, s, ease}] where ease is a lottieEaseSpec result for the segment starting at that entry. */
  function buildLottiePropTrack(entries) {
    if (!isArr(entries) || !entries.length) return { a: 0, k: 0 };
    entries = entries.slice().sort(function (a, b) { return (+a.t || 0) - (+b.t || 0); });
    if (entries.length === 1) return { a: 0, k: entries[0].s };
    var keys = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var dims = isArr(e.s) ? e.s.length : 1;
      var key = { t: round3(+e.t || 0), s: isArr(e.s) ? e.s.slice() : e.s };
      if (i < entries.length - 1) {
        var sp = e.ease || lottieEaseSpec(null, null);
        if (sp.hold) {
          key.h = 1;
          key.o = { x: padEaseArr(0, dims), y: padEaseArr(0, dims) };
          key.i = { x: padEaseArr(1, dims), y: padEaseArr(1, dims) };
        } else {
          key.o = { x: padEaseArr(+sp.x1 || 0, dims), y: padEaseArr(+sp.y1 || 0, dims) };
          key.i = { x: padEaseArr(sp.x2 == null ? 1 : +sp.x2, dims), y: padEaseArr(sp.y2 == null ? 1 : +sp.y2, dims) };
        }
      }
      keys.push(key);
    }
    return { a: 1, k: keys };
  }
  /* Map a layer's simple filter stack to native Lottie effects (blur/shadow/tint).
     Returns { ef:[...], unmapped:[type...] }. Unmapped filters must stay baked as pixels. */
  function lottieEffectStack(layer) {
    layer = layer || {};
    var stack = [];
    if (isArr(layer.fxStack) && layer.fxStack.length) stack = layer.fxStack.slice();
    else {
      var blur0 = +layer.blur || 0;
      if (blur0 > 0) stack.push({ type: 'blur', r: blur0, on: true });
      var sat0 = layer.sat == null ? 100 : +layer.sat;
      if (sat0 !== 100 || (+layer.hue || 0) || (layer.bri != null && +layer.bri !== 100) || (layer.con != null && +layer.con !== 100) || layer.inv) stack.push({ type: 'adjust', on: true });
      if (+layer.chroma > 0) stack.push({ type: 'chroma', on: true });
      var glow0 = (layer.glowOn === undefined ? ((+layer.glow || 0) > 0) : !!layer.glowOn) ? (+layer.glow || 0) : 0;
      if (glow0 > 0) stack.push({ type: 'glow', on: true });
      var sh0 = +layer.shadow || 0;
      if (sh0 > 0) stack.push({ type: 'shadow', on: true, dx: layer.sx == null ? 6 : +layer.sx, dy: layer.sy == null ? 6 : +layer.sy, blur: Math.max(1, sh0 / 2), color: '#000000', alpha: Math.min(1, sh0) });
      var ta0 = +layer.tintAmt || 0;
      if (ta0 > 0) stack.push({ type: 'tint', on: true, color: layer.tintC || '#ff6600', amt: ta0 });
    }
    var ef = [], unmapped = [];
    var ix = 1;
    for (var i = 0; i < stack.length; i++) {
      var it = stack[i];
      if (!it || it.on === false) continue;
      var type = String(it.type || '');
      if (type === 'blur') {
        var br = +it.r || 0; if (br <= 0) continue;
        ef.push({
          ty: 29, nm: 'Gaussian Blur', np: 3, mn: 'ADBE Gaussian Blur 2', ix: ix++, en: 1,
          ef: [
            { ty: 0, nm: 'Blurriness', mn: 'ADBE Gaussian Blur 2-0001', ix: 1, v: { a: 0, k: round3(br) } },
            { ty: 0, nm: 'Blur Dimensions', mn: 'ADBE Gaussian Blur 2-0002', ix: 2, v: { a: 0, k: 1 } },
            { ty: 0, nm: 'Repeat Edge Pixels', mn: 'ADBE Gaussian Blur 2-0003', ix: 3, v: { a: 0, k: 0 } }
          ]
        });
      } else if (type === 'shadow') {
        var sc = parseColor(it.color || '#000000');
        var dx = +it.dx || 0, dy = +it.dy || 0;
        var dist = Math.hypot(dx, dy);
        var dir = (Math.atan2(dy, dx) * 180 / Math.PI); if (dir < 0) dir += 360;
        ef.push({
          ty: 25, nm: 'Drop Shadow', np: 6, mn: 'ADBE Drop Shadow', ix: ix++, en: 1,
          ef: [
            { ty: 2, nm: 'Shadow Color', mn: 'ADBE Drop Shadow-0001', ix: 1, v: { a: 0, k: [round3(sc.r), round3(sc.g), round3(sc.b), round3(sc.a)] } },
            { ty: 0, nm: 'Opacity', mn: 'ADBE Drop Shadow-0002', ix: 2, v: { a: 0, k: round3(clamp01(it.alpha == null ? 0.6 : +it.alpha) * 255) } },
            { ty: 0, nm: 'Direction', mn: 'ADBE Drop Shadow-0003', ix: 3, v: { a: 0, k: round3(dir) } },
            { ty: 0, nm: 'Distance', mn: 'ADBE Drop Shadow-0004', ix: 4, v: { a: 0, k: round3(dist) } },
            { ty: 0, nm: 'Softness', mn: 'ADBE Drop Shadow-0005', ix: 5, v: { a: 0, k: round3(+it.blur || 0) } },
            { ty: 0, nm: 'Shadow Only', mn: 'ADBE Drop Shadow-0006', ix: 6, v: { a: 0, k: 0 } }
          ]
        });
      } else if (type === 'tint') {
        var tc = parseColor(it.color || '#ff6600');
        var amt = clamp(+it.amt == null ? 50 : +it.amt, 0, 100);
        if (amt <= 0) continue;
        ef.push({
          ty: 20, nm: 'Tint', np: 3, mn: 'ADBE Tint', ix: ix++, en: 1,
          ef: [
            { ty: 2, nm: 'Map Black To', mn: 'ADBE Tint-0001', ix: 1, v: { a: 0, k: [round3(tc.r), round3(tc.g), round3(tc.b), round3(tc.a)] } },
            { ty: 2, nm: 'Map White To', mn: 'ADBE Tint-0002', ix: 2, v: { a: 0, k: [1, 1, 1, 1] } },
            { ty: 0, nm: 'Amount to Tint', mn: 'ADBE Tint-0003', ix: 3, v: { a: 0, k: round3(amt) } }
          ]
        });
      } else if (type) {
        if (unmapped.indexOf(type) < 0) unmapped.push(type);
      }
    }
    return { ef: ef, unmapped: unmapped };
  }

  /* buildLottie(opts)
     opts: {
       name, width, height, fps, duration (ticks), assets:[{id,w,h,p}],
       layers: [ { name, index?, opacity? (0..1), slices: [
           { ip, op, shapes:[...] }  // vector shape slice (shape objects in app shape format)
           | { ip, op, image:'assetId' } // embedded image slice
       ] } ]  // layers in bottom-to-top order (matches app LM order)
     }
     Returns a Lottie 5.x JSON object. Vector shapes become real Lottie shape layers;
     non-vector layers are embedded PNG image slices. Holds map to ip/op ticks. */
  function buildLottie(opts) {
    opts = opts || {};
    var width = Math.max(1, Math.floor(num(opts.width, 960)));
    var height = Math.max(1, Math.floor(num(opts.height, 540)));
    var fps = Math.max(1, num(opts.fps, 12));
    var assetsIn = isArr(opts.assets) ? opts.assets : [];
    var assets = assetsIn.map(function (a) {
      return {
        id: String(a.id), w: Math.max(1, Math.floor(num(a.w, width))), h: Math.max(1, Math.floor(num(a.h, height))),
        u: '', p: String(a.p || ''), e: 1
      };
    });
    var assetById = {};
    for (var ai = 0; ai < assets.length; ai++) assetById[assets[ai].id] = assets[ai];
    var layersIn = isArr(opts.layers) ? opts.layers : [];
    var outLayers = [];
    var maxOp = Math.max(1, Math.round(num(opts.duration, 1)));
    var ind = 1;
    // Lottie draws the first layer on top; app layers are bottom-to-top -> reverse.
    for (var li = layersIn.length - 1; li >= 0; li--) {
      var layer = layersIn[li] || {};
      var slices = isArr(layer.slices) ? layer.slices : [];
      var opacity = clamp01(layer.opacity == null ? 1 : layer.opacity);
      for (var si = 0; si < slices.length; si++) {
        var sl = slices[si] || {};
        var ip = Math.max(0, Math.round(num(sl.ip, 0)));
        var op = Math.max(ip + 1, Math.round(num(sl.op, ip + 1)));
        if (op > maxOp) maxOp = op;
        // Map simple timeline transform keyframes (if provided by builder).
        var ks = (sl && sl.ks) ? JSON.parse(JSON.stringify(sl.ks)) : {
          o: { a: 0, k: round3(opacity * 100) },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [0, 0, 0] },
          a: { a: 0, k: [width/2, height/2, 0] },
          s: { a: 0, k: [100, 100, 100] }
        };
        var base = {
          ddd: 0, ind: ind++, nm: String(layer.name || ('Layer ' + (li + 1))) + (slices.length > 1 ? ' f' + (sl.sourceFrame != null ? sl.sourceFrame : si) : ''),
          sr: 1, ao: 0, ip: ip, op: op, st: 0, bm: 0, ks: ks
        };
        if (isArr(layer.ef) && layer.ef.length) base.ef = JSON.parse(JSON.stringify(layer.ef));
        if (sl.image) {
          var asset = assetById[String(sl.image)];
          if (!asset) continue;
          base.ty = 2;
          base.refId = asset.id;
          outLayers.push(base);
        } else {
          var shapes = isArr(sl.shapes) ? sl.shapes : [];
          var groups = [];
          for (var sh = 0; sh < shapes.length; sh++) {
            var g = shapeToLottieItems(shapes[sh], sl.matrix || null);
            for (var gg = 0; gg < g.length; gg++) groups.push(g[gg]);
          }
          if (!groups.length) continue;
          base.ty = 4;
          base.shapes = groups;
          outLayers.push(base);
        }
      }
    }
    return {
      v: '5.7.4',
      fr: fps,
      ip: 0,
      op: maxOp,
      w: width,
      h: height,
      nm: opts.name == null ? 'Flipbook Scene' : String(opts.name),
      ddd: 0,
      assets: assets,
      layers: outLayers,
      meta: {
        g: 'Flipbook Studio',
        format: LOTTIE_FORMAT,
        version: VERSION,
        notes: 'Export: vector layers become shape layers (even-odd holes, variable-width stroke approximation, native timeline/camera easing tangents, simple blur/shadow/tint effects as Lottie effects); raster/rig/text/masked/complex-filtered/blend layers are baked as embedded PNG image slices; holds map to ip/op ticks. Advanced filters, 3D/warp and masks remain baked pixels.'
      }
    };
  }


  /* ---------------- Minimal WebM muxer (VP8/VP9 + WebM alpha BlockAdditional) ---------------- */
  function wmConcat(parts) {
    var total = 0, i;
    for (i = 0; i < parts.length; i++) if (parts[i] && parts[i].length) total += parts[i].length;
    var out = new Uint8Array(total);
    var off = 0;
    for (i = 0; i < parts.length; i++) if (parts[i] && parts[i].length) { out.set(parts[i], off); off += parts[i].length; }
    return out;
  }
  function wmVintSize(n) {
    var v = typeof BigInt !== 'undefined' ? BigInt(Math.max(0, Math.floor(+n || 0))) : null;
    if (typeof BigInt === 'undefined') {
      // Legacy fallback (small sizes only): 4-byte vint.
      var arr4 = new Uint8Array(4);
      arr4[0] = 0x10 | ((n >>> 24) & 0x0F);
      arr4[1] = (n >>> 16) & 255; arr4[2] = (n >>> 8) & 255; arr4[3] = n & 255;
      return arr4;
    }
    var len = 1;
    while (len < 8 && v >= ((BigInt(1) << BigInt(7 * len)) - BigInt(1))) len++;
    var out = new Uint8Array(len);
    for (var i = len - 1; i >= 0; i--) { out[i] = Number(v & BigInt(255)); v >>= BigInt(8); }
    out[0] = out[0] | (1 << (8 - len));
    return out;
  }
  function wmEl(id, parts) {
    var payload = wmConcat(parts || []);
    var idb = id instanceof Uint8Array ? id : new Uint8Array(id);
    return wmConcat([idb, wmVintSize(payload.length), payload]);
  }
  function wmUintBytes(n) {
    n = Math.max(0, Math.floor(+n || 0));
    if (!n) return new Uint8Array([0]);
    var out = [];
    while (n > 0) { out.unshift(n & 255); n = Math.floor(n / 256); }
    return new Uint8Array(out);
  }
  function wmUint(id, n) { return wmEl(id, [wmUintBytes(n)]); }
  function wmStrBytes(s) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(s));
    var a = []; for (var i = 0; i < String(s).length; i++) a.push(String(s).charCodeAt(i) & 255); return new Uint8Array(a);
  }
  function wmStr(id, s) { return wmEl(id, [wmStrBytes(s)]); }
  /* buildWebM(opts)
     opts: { width, height, codec:'vp09.00.10.08'|'vp8', frames:[{data:Uint8Array, alpha?:Uint8Array, timestamp:ms, duration:ms, key?:boolean}] }
     Alpha planes are stored in BlockGroup/BlockAdditions/BlockAdditional (BlockAddID=1), the WebM alpha convention. */
  function buildWebM(opts) {
    opts = opts || {};
    var width = Math.max(1, Math.floor(num(opts.width, 640)));
    var height = Math.max(1, Math.floor(num(opts.height, 360)));
    var codec = String(opts.codec || 'vp09.00.10.08');
    var codecId = /vp8/i.test(codec) ? 'V_VP8' : 'V_VP9';
    var framesIn = isArr(opts.frames) ? opts.frames : [];
    var ebml = wmEl([0x1A, 0x45, 0xDF, 0xA3], [
      wmUint([0x42, 0x86], 1), wmUint([0x42, 0xF7], 1),
      wmUint([0x42, 0xF2], 4), wmUint([0x42, 0xF3], 8),
      wmStr([0x42, 0x82], 'webm'), wmUint([0x42, 0x87], 4), wmUint([0x42, 0x85], 2)
    ]);
    var info = wmEl([0x15, 0x49, 0xA9, 0x66], [
      wmUint([0x2A, 0xD7, 0xB1], 1000000), // TimecodeScale: 1 ms ticks
      wmStr([0x4D, 0x80], 'Flipbook Studio'), wmStr([0x57, 0x41], 'Flipbook Studio')
    ]);
    var video = wmEl([0xE0], [wmUint([0xB0], width), wmUint([0xBA], height)]);
    var track = wmEl([0xAE], [
      wmUint([0xD7], 1), wmUint([0x73, 0xC5], 1), wmUint([0x83], 1),
      wmStr([0x86], codecId), video
    ]);
    var tracks = wmEl([0x16, 0x54, 0xAE, 0x6B], [track]);
    var prepared = [];
    for (var fi = 0; fi < framesIn.length; fi++) {
      var fr = framesIn[fi] || {};
      var data = fr.data;
      if (!(data instanceof Uint8Array)) data = data ? new Uint8Array(data) : null;
      if (!data || !data.length) continue;
      var alpha = fr.alpha;
      if (alpha && !(alpha instanceof Uint8Array)) alpha = new Uint8Array(alpha);
      prepared.push({
        data: data, alpha: alpha && alpha.length ? alpha : null,
        timestamp: Math.max(0, Math.round(num(fr.timestamp, fi * 100))),
        duration: Math.max(0, Math.round(num(fr.duration, 0))),
        key: fr.key !== false
      });
    }
    prepared.sort(function (a, b) { return a.timestamp - b.timestamp; });
    var clusters = [], cur = null;
    for (var pi = 0; pi < prepared.length; pi++) {
      var fr2 = prepared[pi];
      if (!cur || fr2.timestamp - cur.start > 30000) {
        cur = { start: fr2.timestamp, frames: [] };
        clusters.push(cur);
      }
      cur.frames.push(fr2);
    }
    var clusterBytes = [];
    for (var ci = 0; ci < clusters.length; ci++) {
      var cl = clusters[ci];
      var parts = [wmUint([0xE7], cl.start)];
      for (var bi = 0; bi < cl.frames.length; bi++) {
        var bf = cl.frames[bi];
        var rel = Math.max(-32768, Math.min(32767, bf.timestamp - cl.start));
        var blockHead = new Uint8Array([0x81, (rel >> 8) & 255, rel & 255, bf.key ? 0x80 : 0x00]);
        var blockParts = [wmEl([0xA1], [wmConcat([blockHead, bf.data])])];
        if (bf.alpha) {
          var blockMore = wmEl([0xA6], [wmUint([0xEE], 1), wmEl([0xA5], [bf.alpha])]);
          blockParts.push(wmEl([0x75, 0xA1], [blockMore]));
        }
        if (bf.duration > 0) blockParts.push(wmUint([0x9B], bf.duration));
        parts.push(wmEl([0xA0], blockParts));
      }
      clusterBytes.push(wmEl([0x1F, 0x43, 0xB6, 0x75], parts));
    }
    var segment = wmEl([0x18, 0x53, 0x80, 0x67], [info, tracks].concat(clusterBytes));
    return wmConcat([ebml, segment]);
  }

  /* ---------------- Audio WAV sidecar (for GIF/APNG/alpha bundles) ---------------- */
  function audioBufferToWav(buffer){
    if(window.AvaAudioMix&&window.AvaAudioMix.audioBufferToWav) return window.AvaAudioMix.audioBufferToWav(buffer);
    const numCh=Math.min(2, Math.max(1, buffer.numberOfChannels||1));
    const sr=buffer.sampleRate||48000;
    const len=buffer.length|0;
    const bps=16; const block=numCh*2; const dataLen=len*block;
    const ab=new ArrayBuffer(44+dataLen); const v=new DataView(ab);
    function ws(off,str){ for(let i=0;i<str.length;i++) v.setUint8(off+i,str.charCodeAt(i)); }
    ws(0,'RIFF'); v.setUint32(4,36+dataLen,true); ws(8,'WAVE'); ws(12,'fmt ');
    v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,numCh,true);
    v.setUint32(24,sr,true); v.setUint32(28,sr*block,true); v.setUint16(32,block,true); v.setUint16(34,bps,true);
    ws(36,'data'); v.setUint32(40,dataLen,true);
    const ch0=buffer.getChannelData(0); const ch1=numCh>1?buffer.getChannelData(1):ch0;
    let o=44;
    for(let i=0;i<len;i++){
      let s0=Math.max(-1,Math.min(1,ch0[i]||0)); let s1=Math.max(-1,Math.min(1,ch1[i]||0));
      v.setInt16(o, s0<0?s0*0x8000:s0*0x7FFF, true); o+=2;
      v.setInt16(o, s1<0?s1*0x8000:s1*0x7FFF, true); o+=2;
    }
    return new Blob([ab],{type:'audio/wav'});
  }

  async function renderSceneRangeAudioWav(scene,startFrame,endFrame){
    try{ if(typeof ensureAudioReady==='function') await ensureAudioReady(scene); }catch(_){ }
    const AM=window.AvaAudioMix;
    const hasA = AM&&AM.hasSceneAudio ? AM.hasSceneAudio(scene) : !!(scene && (scene.auD||scene.au2D||scene.au3D||((scene.fx||[]).some(c=>c&& (c.d||c.b)))||(scene._sceneScript&&scene._sceneScript.audioCues&&scene._sceneScript.audioCues.length)));
    if(!hasA || typeof OfflineAudioContext==='undefined') return null;
    if(!AM||!AM.renderOfflineMix||!AM.audioBufferToWav) return null;
    const a=Math.max(0,startFrame|0); const b=Math.max(a,endFrame|0);
    try{
      const rendered=await AM.renderOfflineMix([{s:scene,a:a,b:b}],{sampleRate:48000});
      if(!rendered||!rendered.length) return null;
      return AM.audioBufferToWav(rendered);
    }catch(e){ console.error(e); return null; }
  }

  if (typeof window !== 'undefined') window.__renderSceneRangeAudioWav = renderSceneRangeAudioWav;
  function appendAudioButton(filename){
    const body=document.getElementById('mb'); if(!body) return;
    const btn=document.createElement('button'); btn.type='button'; btn.textContent='Save audio WAV (range)';
    btn.title='Export the selected range audio mix as a WAV sidecar (for use with GIF/APNG/PNG sequence).';
    btn.onclick=async()=>{
      btn.disabled=true; btn.textContent='Rendering audio...';
      try{
        const sc=SC[si]; const wav=await renderSceneRangeAudioWav(sc,LO(),HI());
        if(!wav){ btn.textContent='No audio in range'; btn.disabled=false; return; }
        const dl=await useDL(); if(!dl){ btn.textContent='Saving not available'; btn.disabled=false; return; }
        await dl.save({filename:filename||('audio-'+(si+1)+'.wav'), data:wav});
        btn.textContent='Audio saved';
      }catch(e){ console.error(e); btn.textContent='Audio export failed'; btn.disabled=false; }
    };
    body.append(btn);
  }
  /* Browser-level Lottie preparation from live studio state (DOM/canvas required).
     Returns a Lottie JSON object. Pass explicit args or defaults from globals. */
  function buildLottieFromStudio(opts) {
    opts = opts || {};
    var scene = opts.scene || (typeof SC !== 'undefined' ? SC[(typeof si !== 'undefined' ? si : 0)] : null);
    var allFrames = opts.frames || (typeof frames !== 'undefined' ? frames : []);
    var L = opts.layers || (typeof LM !== 'undefined' ? LM : []);
    var Wc = Math.floor(num(opts.width, typeof W !== 'undefined' ? W : 960));
    var Hc = Math.floor(num(opts.height, typeof H !== 'undefined' ? H : 540));
    var fps = Math.max(1, num(opts.fps, (typeof SC !== 'undefined' && SC[si] && SC[si].fps) || 12));
    var a = Math.max(0, Math.floor(num(opts.start, 0)));
    var b = Math.max(a, Math.min(allFrames.length - 1, Math.floor(num(opts.end, allFrames.length - 1))));
    var SH = root.AvaShapes || null;
    var TL = root.AvaTimeline || null;
    var RR = root.AvaRender || null;
    var mkCanvas = function () { var c = document.createElement('canvas'); c.width = Wc; c.height = Hc; return c; };
    var blankCache = new WeakMap();
    function canvasBlank(cv) {
      if (!cv) return true;
      if (blankCache.has(cv)) return blankCache.get(cv);
      var blank = true;
      try {
        var d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        for (var i = 3; i < d.length; i += 4) { if (d[i] !== 0) { blank = false; break; } }
      } catch (_) { blank = true; }
      blankCache.set(cv, blank);
      return blank;
    }
    var anySolo = false;
    for (var s = 0; s < L.length; s++) if (L[s] && L[s].solo) { anySolo = true; break; }
    function soloVisible(idx, depth) {
      if (depth > 8) return false;
      var mm = L[idx]; if (!mm) return false;
      if (mm.solo) return true;
      if (mm.group == null) return false;
      return soloVisible(mm.group, depth + 1);
    }
    function groupHidden(idx, depth) {
      if (depth > 8) return false;
      var mm = L[idx]; if (!mm || mm.group == null) return false;
      var gf = L[mm.group]; if (!gf || gf.type !== 'folder') return false;
      if (!gf.v) return true;
      return groupHidden(mm.group, depth + 1);
    }
    function layerMasks(m) {
      try {
        if (typeof root.__layerMasks === 'function') return root.__layerMasks(m) || [];
        if (isArr(m.masks)) return m.masks;
      } catch (_) { }
      return m && m.mask != null ? [m.mask] : [];
    }
    // Precompute hold tick timeline for [a..b].
    var ticks = [];
    var tick = 0;
    for (var fi = a; fi <= b; fi++) {
      var fr = allFrames[fi] || {};
      var hold = Math.max(1, Math.round(num(fr.h, 1)));
      ticks.push({ ip: tick, op: tick + hold, hold: hold });
      tick += hold;
    }
    var duration = Math.max(1, tick);
    var assets = [];
    var assetSeq = 0;
    var layersOut = [];
    var sceneCam = (scene && isArr(scene.cameraTimeline) && scene.cameraTimeline.length) ? scene.cameraTimeline : null;
    var camList = sceneCam || ((typeof CAM !== 'undefined' && isArr(CAM)) ? CAM : []);
    function tickAtFrame(fidx) {
      var local = Math.max(0, Math.min(ticks.length - 1, Math.round(fidx) - a));
      return ticks[local] ? ticks[local].ip : 0;
    }
    function sampleCameraAt(fidx) {
      try {
        if (TL && typeof TL.sampleCamera === 'function' && isArr(camList) && camList.length) {
          var sc = TL.sampleCamera(camList, fidx, 0);
          if (sc) return sc;
        }
      } catch (_) { }
      try { if (typeof camAt === 'function') { var c = camAt(fidx); if (c) return c; } } catch (_) { }
      if (isArr(camList) && camList.length) {
        var prev = camList[0], next = camList[camList.length - 1];
        for (var ci = 0; ci < camList.length; ci++) {
          if (+camList[ci].f <= fidx) prev = camList[ci];
          if (+camList[ci].f >= fidx) { next = camList[ci]; break; }
        }
        if (prev === next || !next) return prev;
        var u = (+next.f === +prev.f) ? 1 : (fidx - +prev.f) / (+next.f - +prev.f);
        var e = +prev.e || 0;
        var ee = e === 3 ? (u < 1 ? 0 : 1) : (e === 1 ? u * u * (3 - 2 * u) : (e === 2 ? 1 - (1 - u) * (1 - u) : u));
        return { x: (+prev.x || 0) + ((+next.x || 0) - (+prev.x || 0)) * ee, y: (+prev.y || 0) + ((+next.y || 0) - (+prev.y || 0)) * ee, z: (+prev.z || 1) + ((+next.z || 1) - (+prev.z || 1)) * ee, a: (+prev.a || 0) + ((+next.a || 0) - (+prev.a || 0)) * ee };
      }
      return null;
    }
    function kfTrackFor(li) {
      try {
        var tl = scene && scene.layerTimeline && scene.layerTimeline[li];
        var kfs = tl && isArr(tl.keyframes) ? tl.keyframes.slice().sort(function (a2, b2) { return (+a2.f || 0) - (+b2.f || 0); }) : [];
        return kfs;
      } catch (_) { return []; }
    }
    function scaleVal(pr, axis) {
      if (!pr) return 1;
      if (axis === 'x') {
        if (pr.scaleX != null) return +pr.scaleX;
        if (pr.sx != null) return +pr.sx;
        return 1;
      }
      if (pr.scaleY != null) return +pr.scaleY;
      if (pr.sy != null) return +pr.sy;
      return 1;
    }
    function interpPropsAt(kfs, f) {
      if (!kfs || !kfs.length) return {};
      var lo = kfs[0], hi = kfs[kfs.length - 1];
      for (var i2 = 0; i2 < kfs.length; i2++) {
        if (+kfs[i2].f <= f) lo = kfs[i2];
        if (+kfs[i2].f >= f) { hi = kfs[i2]; break; }
      }
      var aP = lo.props || {}, bP = hi.props || {};
      var span = (+hi.f || 0) - (+lo.f || 0);
      var u = span > 0 ? Math.max(0, Math.min(1, (f - (+lo.f || 0)) / span)) : 1;
      function mix(name, def) {
        var av = aP[name] != null ? +aP[name] : (bP[name] != null ? +bP[name] : def);
        var bv = bP[name] != null ? +bP[name] : (aP[name] != null ? +aP[name] : def);
        return av + (bv - av) * u;
      }
      return {
        x: mix('x', 0), y: mix('y', 0), rot: mix('rot', 0),
        scaleX: aP.scaleX != null || bP.scaleX != null ? mix('scaleX', 1) : mix('sx', 1),
        scaleY: aP.scaleY != null || bP.scaleY != null ? mix('scaleY', 1) : mix('sy', 1),
        opacity: mix('opacity', 1)
      };
    }
    function propsAtFrame(li, f, kfs) {
      if (!kfs || !kfs.length) return {};
      for (var ki = 0; ki < kfs.length; ki++) {
        if (Math.abs((+kfs[ki].f || 0) - f) < 0.001) return Object.assign({}, kfs[ki].props || {});
      }
      try {
        if (TL && TL.sampleLayer && scene && scene.layerTimeline) {
          var sm = TL.sampleLayer(scene.layerTimeline, li, f);
          if (sm && sm.props) return Object.assign({}, sm.props);
        }
      } catch (_) { }
      return interpPropsAt(kfs, f);
    }
    function combineProps(props, cam, m, Wc2, Hc2) {
      props = props || {};
      var px = +props.x || 0, py = +props.y || 0;
      var sx = scaleVal(props, 'x'), sy = scaleVal(props, 'y');
      var rot = +props.rot || 0;
      var op = props.opacity == null ? (m.o == null ? 1 : +m.o) : +props.opacity;
      var cz = cam && cam.z != null && isFinite(+cam.z) ? +cam.z : 1;
      var ca = cam && cam.a != null && isFinite(+cam.a) ? +cam.a : 0;
      var cx = cam && cam.x != null && isFinite(+cam.x) ? +cam.x : Wc2 / 2;
      var cy = cam && cam.y != null && isFinite(+cam.y) ? +cam.y : Hc2 / 2;
      var cdx = (Wc2 / 2 - cx) * cz;
      var cdy = (Hc2 / 2 - cy) * cz;
      return {
        p: [round3(px + Wc2 / 2 + cdx), round3(py + Hc2 / 2 + cdy), 0],
        s: [round3(sx * cz * 100), round3(sy * cz * 100), 100],
        r: round3(rot - ca),
        o: round3(clamp01(op) * 100)
      };
    }
    function keyEaseFor(kf, names) {
      if (!kf) return lottieEaseSpec(null, null);
      if (kf.propEase && typeof kf.propEase === 'object') {
        for (var n = 0; n < names.length; n++) {
          if (kf.propEase[names[n]] != null) {
            return lottieEaseSpec(kf.propEase[names[n]], kf.mode === 'hold' ? 'hold' : (kf.mode === 'linear' ? 'linear' : null));
          }
        }
      }
      return lottieEaseSpec(kf.ease, kf.mode || null);
    }
    function buildSliceKs(li, m, framesList) {
      var kfs = kfTrackFor(li);
      var Wc2 = Wc, Hc2 = H;
      function staticKs(vals) {
        return {
          o: { a: 0, k: vals.o }, r: { a: 0, k: vals.r },
          p: { a: 0, k: vals.p }, a: { a: 0, k: [Wc2 / 2, Hc2 / 2, 0] }, s: { a: 0, k: vals.s }
        };
      }
      if (kfs.length > 1) {
        var pk = [], rk = [], sk = [], ok = [];
        for (var ki = 0; ki < kfs.length; ki++) {
          var kf = kfs[ki];
          var f = Math.max(a, Math.min(b, Math.round(+kf.f || 0)));
          var tt = tickAtFrame(f);
          var vals = combineProps(kf.props || {}, sampleCameraAt(f), m, Wc2, Hc2);
          pk.push({ t: tt, s: vals.p, ease: keyEaseFor(kf, ['x', 'y']) });
          rk.push({ t: tt, s: vals.r, ease: keyEaseFor(kf, ['rot']) });
          sk.push({ t: tt, s: vals.s, ease: keyEaseFor(kf, ['scaleX', 'scaleY', 'sx', 'sy']) });
          ok.push({ t: tt, s: vals.o, ease: keyEaseFor(kf, ['opacity']) });
        }
        return { o: buildLottiePropTrack(ok), r: buildLottiePropTrack(rk), p: buildLottiePropTrack(pk), a: { a: 0, k: [Wc2 / 2, Hc2 / 2, 0] }, s: buildLottiePropTrack(sk) };
      }
      var firstF = framesList.length ? framesList[0] : a;
      var lastF = framesList.length ? framesList[framesList.length - 1] : firstF;
      var staticProps = kfs.length === 1 ? (kfs[0].props || {}) : {};
      if (framesList.length <= 1) {
        return staticKs(combineProps(staticProps, sampleCameraAt(firstF), m, Wc2, Hc2));
      }
      // Multi-frame slice: animate camera / layer transform natively at keyframe times.
      var sampleSet = {};
      sampleSet[Math.round(firstF)] = 1;
      sampleSet[Math.round(lastF)] = 1;
      var keysInRange = [];
      if (isArr(camList)) {
        for (var ck = 0; ck < camList.length; ck++) {
          var cf = Math.round(+camList[ck].f || 0);
          if (cf >= firstF && cf <= lastF) { keysInRange.push(camList[ck]); sampleSet[cf] = 1; }
        }
      }
      if (!keysInRange.length) {
        var c0 = sampleCameraAt(firstF), c1 = sampleCameraAt(lastF);
        if (JSON.stringify(c0) !== JSON.stringify(c1)) {
          var cap = Math.min(framesList.length, 120);
          for (var fi = 0; fi < cap; fi++) sampleSet[Math.round(framesList[fi])] = 1;
        }
      }
      if (kfs.length === 1) sampleSet[Math.round(+kfs[0].f || 0)] = 1;
      var sampleFrames = Object.keys(sampleSet).map(function (x) { return +x; }).filter(function (x) { return x >= firstF && x <= lastF; }).sort(function (x, y) { return x - y; });
      if (sampleFrames.length < 2) sampleFrames = [Math.round(firstF), Math.round(lastF)];
      var camKeyByF = {};
      for (var cj = 0; cj < (camList ? camList.length : 0); cj++) camKeyByF[Math.round(+camList[cj].f || 0)] = camList[cj];
      var pE = [], rE = [], sE = [], oE = [];
      var allSame = true, baseVals = null;
      for (var sf = 0; sf < sampleFrames.length; sf++) {
        var fr = sampleFrames[sf];
        var props = kfs.length === 1 ? staticProps : propsAtFrame(li, fr, kfs);
        var vals2 = combineProps(props, sampleCameraAt(fr), m, Wc2, Hc2);
        if (!baseVals) baseVals = vals2;
        if (JSON.stringify(vals2) !== JSON.stringify(baseVals)) allSame = false;
        var ck2 = camKeyByF[fr];
        var ez = ck2 ? lottieEaseSpec((+ck2.e) || 0, (+ck2.e) === 3 ? 'hold' : null) : { x1: 0, y1: 0, x2: 1, y2: 1 };
        var tt2 = tickAtFrame(fr);
        pE.push({ t: tt2, s: vals2.p, ease: ez });
        rE.push({ t: tt2, s: vals2.r, ease: ez });
        sE.push({ t: tt2, s: vals2.s, ease: ez });
        oE.push({ t: tt2, s: vals2.o, ease: ez });
      }
      if (allSame && baseVals) return staticKs(baseVals);
      return { o: buildLottiePropTrack(oE), r: buildLottiePropTrack(rE), p: buildLottiePropTrack(pE), a: { a: 0, k: [Wc2 / 2, Hc2 / 2, 0] }, s: buildLottiePropTrack(sE) };
    }
    for (var li = 0; li < L.length; li++) {
      var m = L[li];
      if (!m || !m.v || m.type === 'folder' || m.maskRole || m.guide) continue;
      if (m.type === 'mask' && m.maskRole) continue;
      if (groupHidden(li, 0)) continue;
      if (anySolo && !soloVisible(li, 0)) continue;
      var isSpecial = (m.type === 'rig' || m.type === 'bone' || m.type === 'symbol') || m._sceneScript || m._specAnim;
      var fxInfo = lottieEffectStack(m);
      var hasHeavyFx = !!(
        (m.fxStack && fxInfo.unmapped.length) ||
        +m.chroma || +m.rotX || +m.rotY || +m.rotZ3d || +m.zPos || m.warp ||
        (m.blend && m.blend !== 'source-over') || layerMasks(m).length ||
        (!isArr(m.fxStack) || !m.fxStack.length) && (+m.chroma || (m.sat != null && +m.sat !== 100) || (+m.hue || 0) || (m.bri != null && +m.bri !== 100) || (m.con != null && +m.con !== 100) || m.inv || +m.glow)
      );
      var slices = [];
      var imageByData = {};
      for (var ix = 0; ix < ticks.length; ix++) {
        var fidx = a + ix;
        var frm = allFrames[fidx];
        if (!frm) continue;
        var slice = { ip: ticks[ix].ip, op: ticks[ix].op, sourceFrame: fidx, frames: [fidx] };
        var vecList = (frm.v && isArr(frm.v[li])) ? frm.v[li] : [];
        var q = (m.s && m.sc) ? m.sc : (frm.c && frm.c[li]);
        var hasText = isArr(frm.txt) && frm.txt.some(function (t) { return t && !t.hidden && t.layer === li; });
        var mat = null;
        try {
          if (TL && TL.sampleLayer && scene && scene.layerTimeline) {
            var smp = RR && RR.layerMatrix ? RR.layerMatrix(scene, li, fidx, null) : null;
            if (smp) mat = smp;
            else {
              var sample = TL.sampleLayer(scene.layerTimeline, li, fidx);
              if (sample && sample.props && TL.hasTransformProps && TL.hasTransformProps(sample.props)) mat = TL.propsToMatrix(sample.props);
            }
          }
        } catch (_) { mat = null; }
        if (!mat && q && q._t) mat = q._t;
        var canVector = vecList.length > 0 && !isSpecial && !hasHeavyFx && !hasText && canvasBlank(q);
        if (canVector && SH) {
          // Parent offset (compose adds it for raster; keep vector layers aligned too).
          var pOff = [0, 0];
          try { if (typeof root.__upgradeParentOffset === 'function') pOff = root.__upgradeParentOffset(li, frm, m) || [0, 0]; } catch (_) { }
          var mm2 = mat ? mat.slice() : null;
          if (pOff[0] || pOff[1]) {
            if (mm2) { mm2[4] = (+mm2[4] || 0) + (+pOff[0] || 0); mm2[5] = (+mm2[5] || 0) + (+pOff[1] || 0); }
            else mm2 = [1, 0, 0, 1, +pOff[0] || 0, +pOff[1] || 0];
          }
          var shapesT = [];
          for (var vi = 0; vi < vecList.length; vi++) {
            var sh = vecList[vi];
            if (!sh || !isArr(sh.p) || !sh.p.length) continue;
            if (mm2) {
              var ns = JSON.parse(JSON.stringify(sh));
              for (var pk2 = 0; pk2 < ns.p.length; pk2++) {
                var nd = ns.p[pk2];
                var tp = applyMatrixPt(mm2, +nd[0], +nd[1]);
                nd[0] = tp[0]; nd[1] = tp[1];
                if (nd.length > 4 && (nd[3] || nd[4])) {
                  var hin = applyMatrixVec(mm2, +nd[3] || 0, +nd[4] || 0);
                  nd[3] = hin[0]; nd[4] = hin[1];
                } else if (nd.length > 4) { nd[3] = nd[3] || 0; nd[4] = nd[4] || 0; }
                if (nd.length > 6 && (nd[5] || nd[6])) {
                  var hout = applyMatrixVec(mm2, +nd[5] || 0, +nd[6] || 0);
                  nd[5] = hout[0]; nd[6] = hout[1];
                } else if (nd.length > 6) { nd[5] = nd[5] || 0; nd[6] = nd[6] || 0; }
              }
              var nf = normalizeFill(ns.fill);
              if (nf && nf.type !== 'solid') {
                if (nf.type === 'linear') {
                  var gp0 = applyMatrixPt(mm2, nf.x0, nf.y0), gp1 = applyMatrixPt(mm2, nf.x1, nf.y1);
                  ns.fill.x0 = gp0[0]; ns.fill.y0 = gp0[1]; ns.fill.x1 = gp1[0]; ns.fill.y1 = gp1[1];
                } else {
                  var gc0 = applyMatrixPt(mm2, nf.cx, nf.cy);
                  var gvec = applyMatrixVec(mm2, nf.r1, 0);
                  ns.fill.cx = gc0[0]; ns.fill.cy = gc0[1];
                  ns.fill.r1 = Math.max(0.001, Math.hypot(gvec[0], gvec[1]));
                }
              }
              shapesT.push(ns);
            } else {
              shapesT.push(sh);
            }
          }
          if (shapesT.length) {
            slice.shapes = shapesT;
            slice.matrix = null; // already baked into shape coordinates
            slice.opacity = (m.o == null ? 1 : +m.o);
            slice.mergeKey = 'v:' + JSON.stringify(shapesT);
            slices.push(slice);
            continue;
          }
        }
        // Raster/rig/mixed/text/effects layer: render only this layer through compose.
        var tmp = mkCanvas(), tx = tmp.getContext('2d');
        var prevRF = root._renderFrame;
        root._renderFrame = fidx;
        try {
          if (typeof root.compose === 'function') {
            root.compose(frm, tx, { tFloat: fidx, layerOnly: li, export: true, frameIndex: fidx });
          } else {
            tx.drawImage(q || mkCanvas(), 0, 0);
          }
        } catch (_) { try { if (q) tx.drawImage(q, 0, 0); } catch (__) { } }
        root._renderFrame = prevRF;
        var dataUrl = tmp.toDataURL('image/png');
        var assetId = imageByData[dataUrl];
        if (!assetId) {
          assetId = 'img_' + (assetSeq++);
          imageByData[dataUrl] = assetId;
          assets.push({ id: assetId, w: Wc, h: Hc, p: dataUrl });
        }
        slice.image = assetId;
        slice.opacity = 1;
        slice.mergeKey = 'i:' + assetId;
        slices.push(slice);
      }
      if (!slices.length) continue;
      // Merge adjacent identical slices (raster asset reuse or static vector shapes) to reduce baked layers.
      var merged = [];
      for (var mi = 0; mi < slices.length; mi++) {
        var cur = slices[mi], prev = merged[merged.length - 1];
        if (prev && cur.mergeKey && prev.mergeKey === cur.mergeKey && prev.op === cur.ip) {
          prev.op = cur.op;
          prev.frames = prev.frames.concat(cur.frames || [cur.sourceFrame]);
        } else {
          merged.push(cur);
        }
      }
      for (var smi = 0; smi < merged.length; smi++) {
        var msl = merged[smi];
        try { msl.ks = buildSliceKs(li, m, msl.frames || [msl.sourceFrame]); } catch (_) { }
        delete msl.mergeKey;
        delete msl.frames;
      }
      var lout = {
        name: m.n || ('Layer ' + (li + 1)),
        index: li,
        opacity: (m.o == null ? 1 : +m.o),
        slices: merged
      };
      if (fxInfo.ef.length && merged.every(function (sl) { return !!sl.shapes; })) lout.ef = fxInfo.ef;
      layersOut.push(lout);
    }
    var sceneName = (scene && (scene.n || scene.name)) || 'Flipbook Scene';
    return buildLottie({
      name: sceneName,
      width: Wc, height: Hc, fps: fps,
      duration: duration,
      assets: assets,
      layers: layersOut
    });
  }

  var api = {
    VERSION: VERSION,
    META_FORMAT: META_FORMAT,
    LOTTIE_FORMAT: LOTTIE_FORMAT,
    parseColor: parseColor,
    normalizeFill: normalizeFill,
    quantizeFrame: quantizeFrame,
    buildGlobalPalette: buildGlobalPalette,
    lzwEncode: lzwEncode,
    encodeGIF: encodeGIF,
    crc32: crc32,
    parsePNG: parsePNG,
    buildAPNG: buildAPNG,
    buildSpritesheetMeta: buildSpritesheetMeta,
    buildSequenceMeta: buildSequenceMeta,
    lottiePathFromShape: lottiePathFromShape,
    shapeToLottieItems: shapeToLottieItems,
    buildLottie: buildLottie,
    buildLottieFromStudio: buildLottieFromStudio,
    lottieEaseSpec: lottieEaseSpec,
    lottieKeyEaseFor: lottieKeyEaseFor,
    buildLottiePropTrack: buildLottiePropTrack,
    lottieEffectStack: lottieEffectStack,
    buildWebM: buildWebM
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaExportExtras = api;

  /* ---------------- browser wiring ---------------- */
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  function $(id) { return document.getElementById(id); }

  function renderFrameToBCtx(ctx2, fi, alpha, mode) {
    if (root.AvaRender && root.AvaRender.renderFrame) {
      return root.AvaRender.renderFrame(ctx2, SC[si], frames, fi, {
        alpha: alpha, bg: bg, cameras: CAM, caps: CAPS,
        flashes: (SC[si] && SC[si].flashes) || FLASHES, mode: mode
      });
    }
    if (typeof camDraw === 'function') {
      return camDraw(ctx2, frames[fi], alpha ? 'transparent' : bg, camAt(fi), CAPS, fi, (SC[si] && SC[si].flashes) || FLASHES);
    }
    return null;
  }

  async function exportAnimatedGIF() {
    if (typeof busy !== 'undefined' && busy) return null;
    if (typeof playing !== 'undefined' && playing && typeof stop === 'function') stop();
    if (typeof commit === 'function') commit();
    busy = true;
    var btn = $('exgif'); if (btn) btn.disabled = true;
    try {
      var a = LO(), b = HI();
      var count = Math.max(1, b - a + 1);
      var fps = (+($('gifFps') && $('gifFps').value) || +$('fps').value || 12);
      var alpha = !!($('expAlpha') && $('expAlpha').checked);
      var paletteMode = ($('gifPalette') && $('gifPalette').value === 'global') ? 'global' : 'per-frame';
      var maxColors = ($('gifColors') && +$('gifColors').value) ? Math.max(2, Math.min(256, Math.floor(+$('gifColors').value))) : 256;
      var dither = $('gifDither') ? !!$('gifDither').checked : true;
      var tmp = mk(), tx = tmp.getContext('2d', { willReadFrequently: true });
      var list = [];
      var info = $('info');
      if (info) info.textContent = 'Exporting animated GIF...';
      for (var i = 0; i < count; i++) {
        var fi = a + i;
        var fr = frames[fi];
        if (!fr) continue;
        tx.setTransform(1, 0, 0, 1, 0, 0);
        tx.clearRect(0, 0, W, H);
        renderFrameToBCtx(tx, fi, alpha, 'gif');
        var img = tx.getImageData(0, 0, W, H);
        list.push({ data: img.data, hold: Math.max(1, +fr.h || 1), label: fr.label });
        if (i % 3 === 0) {
          if (info) info.textContent = 'Exporting animated GIF ' + (i + 1) + '/' + count + '...';
          await new Promise(function (r) { setTimeout(r, 0); });
        }
      }
      var bytes = encodeGIF(list, { width: W, height: H, fps: fps, transparent: alpha, loop: 0, paletteMode: paletteMode, maxColors: maxColors, dither: dither });
      var blob = new Blob([bytes], { type: 'image/gif' });
      var url = URL.createObjectURL(blob);
      var preview = document.createElement('img');
      preview.alt = 'Animated GIF preview';
      preview.src = url;
      preview.style.maxWidth = '100%';
      var name = 'animation-' + (si + 1) + (alpha ? '-alpha' : '') + '.gif';
      if (typeof show === 'function') show(preview, 'Animated GIF exported (' + list.length + ' frames' + (alpha ? ', 1-bit transparent' : '') + ', ' + maxColors + '-color ' + (paletteMode === 'global' ? 'global' : 'adaptive per-frame') + ' palette' + (dither ? ', dithered' : ', no dither') + ', ' + fps + ' fps). Accumulated GIF delays keep hold timing accurate. GIF has no audio track - use Save audio WAV for a sidecar.', { b: blob, n: name });
      appendAudioButton('audio-' + (si + 1) + '.wav');
      if (info) info.textContent = 'Animated GIF exported (' + list.length + ' frames).';
      if (typeof flash === 'function') flash('Animated GIF exported');
      return bytes;
    } catch (e) {
      console.error(e);
      if (typeof flash === 'function') flash('GIF export failed: ' + ((e && e.message) || e));
      return null;
    } finally {
      busy = false;
      if (btn) btn.disabled = false;
      if (typeof sync === 'function') sync();
    }
  }

  async function exportAPNG() {
    if (typeof busy !== 'undefined' && busy) return null;
    if (typeof playing !== 'undefined' && playing && typeof stop === 'function') stop();
    if (typeof commit === 'function') commit();
    busy = true;
    var btn = $('exapng'); if (btn) btn.disabled = true;
    try {
      var a = LO(), b = HI();
      var count = Math.max(1, b - a + 1);
      var fps = +$('fps').value || 12;
      var alpha = !!($('expAlpha') && $('expAlpha').checked);
      var tmp = mk(), tx = tmp.getContext('2d');
      var pngFrames = [];
      var info = $('info');
      if (info) info.textContent = 'Exporting APNG...';
      for (var i = 0; i < count; i++) {
        var fi = a + i;
        var fr = frames[fi];
        if (!fr) continue;
        tx.setTransform(1, 0, 0, 1, 0, 0);
        tx.clearRect(0, 0, W, H);
        renderFrameToBCtx(tx, fi, alpha, 'apng');
        var blob = await new Promise(function (r) { tmp.toBlob(r, 'image/png'); });
        if (!blob) continue;
        var buf = new Uint8Array(await blob.arrayBuffer());
        pngFrames.push({ data: buf, hold: Math.max(1, +fr.h || 1) });
        if (i % 3 === 0) {
          if (info) info.textContent = 'Exporting APNG ' + (i + 1) + '/' + count + '...';
          await new Promise(function (r) { setTimeout(r, 0); });
        }
      }
      var apng = buildAPNG(pngFrames, { fps: fps, loops: 0 });
      var outBlob = new Blob([apng], { type: 'image/apng' });
      var url = URL.createObjectURL(outBlob);
      var preview = document.createElement('img');
      preview.alt = 'Animated PNG preview';
      preview.src = url;
      preview.style.maxWidth = '100%';
      var name = 'animation-' + (si + 1) + (alpha ? '-alpha' : '') + '.apng';
      if (typeof show === 'function') show(preview, 'Animated PNG (APNG) exported (' + pngFrames.length + ' frames' + (alpha ? ', alpha' : '') + '). Full 8-bit alpha animation; holds map to APNG frame delays. APNG has no audio track — use Save audio WAV for a sidecar.', { b: outBlob, n: name });
      appendAudioButton('audio-' + (si + 1) + '.wav');
      if (info) info.textContent = 'APNG exported (' + pngFrames.length + ' frames).';
      if (typeof flash === 'function') flash('APNG exported');
      return apng;
    } catch (e) {
      console.error(e);
      if (typeof flash === 'function') flash('APNG export failed: ' + ((e && e.message) || e));
      return null;
    } finally {
      busy = false;
      if (btn) btn.disabled = false;
      if (typeof sync === 'function') sync();
    }
  }

  function exportLottieJSON() {
    if (typeof busy !== 'undefined' && busy) return null;
    if (typeof playing !== 'undefined' && playing && typeof stop === 'function') stop();
    if (typeof commit === 'function') commit();
    try {
      var info = $('info');
      if (info) info.textContent = 'Building Lottie JSON...';
      var doc = buildLottieFromStudio({
        start: LO(), end: HI(),
        fps: +$('fps').value || 12,
        width: W, height: H
      });
      var blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
      var div = document.createElement('div');
      div.textContent = 'Lottie JSON ready (' + doc.layers.length + ' layer slices, ' + doc.assets.length + ' embedded image asset' + (doc.assets.length === 1 ? '' : 's') + ').';
      var name = 'scene-' + (si + 1) + '.lottie.json';
      if (typeof show === 'function') show(div, 'Lottie export: vector layers become Lottie shape layers with native easing tangents and simple blur/shadow/tint effects (fx stack); camera timeline keys map to animated transforms (including easing); static slices are merged. Raster/rig/text/masked/complex-filtered/blend layers are embedded as PNG image slices with hold timing. Masks, 3D/warp and advanced filters remain baked.', { b: blob, n: name });
      if (info) info.textContent = 'Lottie JSON exported (' + doc.layers.length + ' layers).';
      if (typeof flash === 'function') flash('Lottie JSON exported');
      if (typeof window !== 'undefined') window.__lastLottieExport = doc;
      return doc;
    } catch (e) {
      console.error(e);
      if (typeof flash === 'function') flash('Lottie export failed: ' + ((e && e.message) || e));
      return null;
    }
  }

  /* Append a "Save JSON metadata" button to the current export modal. */
  function appendMetaButton(meta, filename) {
    var body = document.getElementById('mb');
    if (!body || !meta) return null;
    var blob = new Blob([JSON.stringify(meta, null, 2)], { type: 'application/json' });
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Save JSON metadata';
    btn.title = 'Companion metadata for the exported sheet/sequence';
    btn.onclick = async function () {
      var dl = await useDL();
      if (!dl) { btn.textContent = 'Saving not available'; return; }
      try { await dl.save({ filename: filename || 'metadata.json', data: blob }); btn.textContent = 'Saved'; }
      catch (e) { btn.textContent = (e && e.code === 'declined') ? 'Save cancelled' : 'Could not save'; }
    };
    body.append(btn);
    return btn;
  }

  async function pickAlphaCodec(W2, H2, fps) {
    if (typeof window === 'undefined' || typeof window.VideoEncoder === 'undefined' || typeof window.VideoFrame === 'undefined') return null;
    var codecs = ['vp09.00.10.08', 'vp8'];
    for (var ci = 0; ci < codecs.length; ci++) {
      try {
        var sup = await window.VideoEncoder.isConfigSupported({
          codec: codecs[ci], width: W2, height: H2, framerate: fps,
          bitrate: Math.max(200000, Math.min(12000000, Math.round(W2 * H2 * fps * 0.12)))
        });
        if (sup && sup.supported) return codecs[ci];
      } catch (_) { }
    }
    return null;
  }

  async function encodeAlphaWebMResult(a, b, fps, onProgress) {
    var codec = await pickAlphaCodec(W, H, fps);
    if (!codec) return null;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    var acv = document.createElement('canvas'); acv.width = W; acv.height = H;
    var acx = acv.getContext('2d', { willReadFrequently: true });
    var colorChunks = [], alphaChunks = [], errors = [];
    var cfg = {
      codec: codec, width: W, height: H, framerate: fps,
      bitrate: Math.max(200000, Math.min(12000000, Math.round(W * H * fps * 0.12)))
    };
    var colorEnc = new window.VideoEncoder({
      output: function (chunk) {
        var buf = new Uint8Array(chunk.byteLength); chunk.copyTo(buf);
        colorChunks.push({ data: buf, timestamp: Math.round(chunk.timestamp / 1000), duration: Math.round((chunk.duration || 0) / 1000), key: chunk.type === 'key' });
      },
      error: function (e) { errors.push(e); }
    });
    var alphaEnc = new window.VideoEncoder({
      output: function (chunk) {
        var buf = new Uint8Array(chunk.byteLength); chunk.copyTo(buf);
        alphaChunks.push({ data: buf, timestamp: Math.round(chunk.timestamp / 1000), duration: Math.round((chunk.duration || 0) / 1000), key: chunk.type === 'key' });
      },
      error: function (e) { errors.push(e); }
    });
    colorEnc.configure(cfg);
    alphaEnc.configure(cfg);
    var count = Math.max(1, b - a + 1);
    var tsMs = 0;
    var total = 0;
    try {
      for (var i = 0; i < count; i++) {
        var fi = a + i;
        var fr = frames[fi];
        if (!fr) continue;
        var hold = Math.max(1, +fr.h || 1);
        var durMs = Math.max(1, Math.round(hold / fps * 1000));
        cx.setTransform(1, 0, 0, 1, 0, 0);
        cx.clearRect(0, 0, W, H);
        renderFrameToBCtx(cx, fi, true, 'alpha-video-webm');
        acx.setTransform(1, 0, 0, 1, 0, 0);
        acx.clearRect(0, 0, W, H);
        acx.drawImage(cv, 0, 0);
        var id = acx.getImageData(0, 0, W, H);
        var d = id.data;
        for (var p = 0; p < d.length; p += 4) {
          var av = d[p + 3];
          d[p] = av; d[p + 1] = av; d[p + 2] = av; d[p + 3] = 255;
        }
        acx.putImageData(id, 0, 0);
        var vfColor = new window.VideoFrame(cv, { timestamp: tsMs * 1000, duration: durMs * 1000 });
        var vfAlpha = new window.VideoFrame(acv, { timestamp: tsMs * 1000, duration: durMs * 1000 });
        colorEnc.encode(vfColor, { keyFrame: true });
        alphaEnc.encode(vfAlpha, { keyFrame: true });
        vfColor.close(); vfAlpha.close();
        tsMs += durMs;
        total++;
        if (i % 3 === 0 && typeof onProgress === 'function') onProgress(i + 1, count);
        if (i % 3 === 0) await new Promise(function (r) { setTimeout(r, 0); });
      }
      await colorEnc.flush();
      await alphaEnc.flush();
    } catch (e) {
      errors.push(e);
    }
    try { colorEnc.close(); } catch (_) { }
    try { alphaEnc.close(); } catch (_) { }
    if (errors.length) throw errors[0];
    if (!colorChunks.length) return null;
    var n = Math.min(colorChunks.length, alphaChunks.length || 0);
    var outFrames = [];
    for (var k = 0; k < colorChunks.length; k++) {
      var cc = colorChunks[k];
      var ac = k < alphaChunks.length ? alphaChunks[k] : null;
      outFrames.push({
        data: cc.data, alpha: ac ? ac.data : null,
        timestamp: cc.timestamp, duration: cc.duration || (k + 1 < colorChunks.length ? colorChunks[k + 1].timestamp - cc.timestamp : 100),
        key: cc.key
      });
    }
    var bytes = buildWebM({ width: W, height: H, codec: codec, frames: outFrames });
    return { bytes: bytes, codec: codec, frames: total, mime: 'video/webm' };
  }

  async function exportAlphaVideoWebM() {
    if (typeof busy !== 'undefined' && busy) return null;
    if (typeof playing !== 'undefined' && playing && typeof stop === 'function') stop();
    if (typeof commit === 'function') commit();
    busy = true;
    var btn = $('exalpha'); if (btn) btn.disabled = true;
    try {
      var a = LO(), b = HI();
      var fps = +$('fps').value || 12;
      var info = $('info');
      if (info) info.textContent = 'Encoding WebM with alpha (WebCodecs)...';
      var res = await encodeAlphaWebMResult(a, b, fps, function (done, tot) {
        if (info) info.textContent = 'Encoding WebM with alpha ' + done + '/' + tot + '...';
      });
      if (!res) {
        if (info) info.textContent = 'Browser WebM alpha not supported in this browser; use Alpha video ZIP + ffmpeg fallback.';
        return { ok: false, reason: 'unsupported' };
      }
      var blob = new Blob([res.bytes], { type: 'video/webm' });
      var url = URL.createObjectURL(blob);
      var preview = document.createElement('video');
      preview.controls = true; preview.src = url; preview.style.maxWidth = '100%';
      var name = 'animation-' + (si + 1) + '-alpha.webm';
      if (typeof show === 'function') show(preview, 'Alpha WebM exported in-browser (' + res.frames + ' frames, ' + res.codec + ', VP8/VP9 color + alpha plane in WebM BlockAdditional). Audio is not muxed in browser WebM ? use Save audio WAV for a sidecar, or the Alpha video ZIP + ffmpeg scripts for audio+alpha muxing.', { b: blob, n: name });
      appendAudioButton('audio-' + (si + 1) + '.wav');
      if (typeof window !== 'undefined') window.__lastAlphaWebM = res.bytes;
      if (info) info.textContent = 'Alpha WebM exported (' + res.frames + ' frames).';
      if (typeof flash === 'function') flash('Alpha WebM exported');
      return { ok: true, bytes: res.bytes, mime: res.mime, codec: res.codec, frames: res.frames, name: name };
    } catch (e) {
      console.error(e);
      if (typeof flash === 'function') flash('Alpha WebM export failed: ' + ((e && e.message) || e));
      return { ok: false, reason: String((e && e.message) || e) };
    } finally {
      busy = false;
      if (btn) btn.disabled = false;
      if (typeof sync === 'function') sync();
    }
  }

  async function exportAlphaVideoAuto() {
    var want = !!($('expAlphaWebm') && $('expAlphaWebm').checked);
    if (want) {
      var res = await exportAlphaVideoWebM();
      if (res && res.ok) return res;
      if (typeof flash === 'function') flash('Browser WebM alpha unavailable; using PNG sequence ZIP + ffmpeg fallback');
    }
    return exportAlphaVideoPath();
  }

  /* Alpha video path: transparent PNG sequence ZIP + meta.json with ffmpeg
     alpha-video commands (WebM VP9 yuva420p / ProRes 4444). Browser MP4/WebM
     recordings are opaque; this is the honest alpha path. */
  async function exportAlphaVideoPath() {
    if (typeof busy !== 'undefined' && busy) return null;
    if (typeof playing !== 'undefined' && playing && typeof stop === 'function') stop();
    if (typeof commit === 'function') commit();
    busy = true;
    var btn = $('exalpha'); if (btn) btn.disabled = true;
    try {
      var a = LO(), b = HI();
      var count = Math.max(1, b - a + 1);
      var fps = +$('fps').value || 12;
      var tmp = mk(), tx = tmp.getContext('2d');
      var pad = Math.max(3, String(b + 1).length);
      var files = [], names = [], frameList = [];
      var info = $('info');
      if (info) info.textContent = 'Exporting alpha video path (transparent PNG sequence)...';
      for (var i = 0; i < count; i++) {
        var fi = a + i;
        var fr = frames[fi];
        if (!fr) continue;
        tx.setTransform(1, 0, 0, 1, 0, 0);
        tx.clearRect(0, 0, W, H);
        renderFrameToBCtx(tx, fi, true, 'alpha-video');
        var blob = await new Promise(function (r) { tmp.toBlob(r, 'image/png'); });
        if (!blob) continue;
        var buf = new Uint8Array(await blob.arrayBuffer());
        var nm = 'frame_' + String(fi + 1).padStart(pad, '0') + '.png';
        files.push({ name: nm, data: buf });
        names.push(nm);
        frameList.push({ hold: Math.max(1, +fr.h || 1), label: fr.label, comment: fr.comment });
        if (i % 5 === 0) {
          if (info) info.textContent = 'Exporting alpha video path ' + (i + 1) + '/' + count + '...';
          await new Promise(function (r) { setTimeout(r, 0); });
        }
      }
      var meta = buildSequenceMeta({
        sceneName: (SC[si] && (SC[si].n || SC[si].name)) || '', width: W, height: H, fps: fps,
        alpha: true, frameStart: a, frames: frameList, files: names, pad: pad,
        pattern: 'frame_%0' + pad + 'd.png'
      });
      // Try to include audio sidecar + one-click encode scripts for the alpha path.
      try {
        const wav = await renderSceneRangeAudioWav(SC[si], a, b);
        if (wav) {
          const wavBuf = new Uint8Array(await wav.arrayBuffer());
          files.push({ name: 'audio.wav', data: wavBuf });
          meta.audio = { file: 'audio.wav', format: 'wav', note: 'Range audio mix sidecar. Add -i audio.wav when encoding.' };
          meta.videoHints.ffmpegWebmAlphaWithAudio = meta.videoHints.ffmpegWebmAlpha.replace(' out-alpha.webm', ' -i audio.wav -c:a libopus out-alpha.webm');
          meta.videoHints.ffmpegProRes4444WithAudio = meta.videoHints.ffmpegProRes4444.replace(' out-alpha.mov', ' -i audio.wav -c:a pcm_s16le out-alpha.mov');
        }
      } catch(_){ }
      const cmd = [
        '@echo off',
        'REM Alpha video export helper (requires ffmpeg on PATH)',
        meta.videoHints.ffmpegWebmAlphaWithAudio || meta.videoHints.ffmpegWebmAlpha,
        meta.videoHints.ffmpegProRes4444WithAudio || meta.videoHints.ffmpegProRes4444,
        'echo Done.'
      ].join('\r\n');
      const sh = [
        '#!/usr/bin/env bash',
        '# Alpha video export helper (requires ffmpeg on PATH)',
        meta.videoHints.ffmpegWebmAlphaWithAudio || meta.videoHints.ffmpegWebmAlpha,
        meta.videoHints.ffmpegProRes4444WithAudio || meta.videoHints.ffmpegProRes4444,
        'echo Done.'
      ].join('\n');
      files.push({ name: 'encode-alpha.cmd', data: new TextEncoder().encode(cmd) });
      files.push({ name: 'encode-alpha.sh', data: new TextEncoder().encode(sh) });
      var metaBytes = new TextEncoder().encode(JSON.stringify(meta, null, 2));
      files.push({ name: 'meta.json', data: metaBytes });
      var zip = makeZip(files);
      var div = document.createElement('div');
      div.innerHTML = '<b>Alpha video path</b><div style="font-size:12px;margin-top:6px">Transparent PNG sequence + meta.json' + (meta.audio ? ' + audio.wav' : '') + ' + encode-alpha scripts ready.<br>Encode for true alpha (ffmpeg):<br><code>' +
        escapeHtml(meta.videoHints.ffmpegWebmAlphaWithAudio || meta.videoHints.ffmpegWebmAlpha) + '</code><br><code>' + escapeHtml(meta.videoHints.ffmpegProRes4444WithAudio || meta.videoHints.ffmpegProRes4444) + '</code><br><span style="opacity:.8">Or run encode-alpha.cmd / encode-alpha.sh from the extracted ZIP.</span></div>';
      var name = 'alpha-frames-' + (si + 1) + '.zip';
      if (typeof show === 'function') show(div, 'Alpha video path exported (' + (names.length) + ' transparent PNG frames + meta.json' + (meta.audio ? ' + audio.wav' : '') + ' + encode scripts). Browser clip/film recording stays opaque.', { b: zip, n: name });
      if (info) info.textContent = 'Alpha video path exported (' + (files.length - 1) + ' transparent frames).';
      if (typeof flash === 'function') flash('Alpha video path exported');
      return files.length - 1;
    } catch (e) {
      console.error(e);
      if (typeof flash === 'function') flash('Alpha video path failed: ' + ((e && e.message) || e));
      return null;
    } finally {
      busy = false;
      if (btn) btn.disabled = false;
      if (typeof sync === 'function') sync();
    }
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  // Expose browser actions (also used by tests / command hook).
  root.__exportAnimatedGIF = exportAnimatedGIF;
  root.__exportAPNG = exportAPNG;
  root.__exportAlphaVideoPath = exportAlphaVideoPath;
  root.__exportAlphaVideoWebM = exportAlphaVideoWebM;
  root.__exportAlphaVideoAuto = exportAlphaVideoAuto;
  root.__exportLottie = exportLottieJSON;
  root.__buildLottieFromStudio = buildLottieFromStudio;
  root.__exportExtrasMetaButton = appendMetaButton;

  function bind() {
    var gifBtn = $('exgif');
    if (gifBtn) gifBtn.onclick = exportAnimatedGIF;
    var apngBtn = $('exapng');
    if (apngBtn) apngBtn.onclick = exportAPNG;
    var alphaBtn = $('exalpha');
    if (alphaBtn) alphaBtn.onclick = exportAlphaVideoAuto;
    var lottieBtn = $('exlottie');
    if (lottieBtn) lottieBtn.onclick = exportLottieJSON;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();

})(typeof globalThis !== 'undefined' ? globalThis : this);
