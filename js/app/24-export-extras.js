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

  /* Quantize one RGBA frame to an indexed palette.
     opts: { transparent:boolean, maxColors:number (<=256), alphaThreshold:number, dither:boolean, width:number, height:number } */
  function quantizeFrame(rgba, opts) {
    opts = opts || {};
    var transparent = !!opts.transparent;
    var alphaThreshold = num(opts.alphaThreshold, 128);
    var maxColors = clamp(Math.floor(num(opts.maxColors, 256)), 2, 256);
    var limit = transparent ? Math.min(255, maxColors) : maxColors;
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
    var paletteEntries;
    if (!entries.length) {
      paletteEntries = [{ r: 0, g: 0, b: 0 }];
    } else if (entries.length <= limit) {
      paletteEntries = entries.map(function (e) { return { r: e.r, g: e.g, b: e.b }; });
    } else {
      paletteEntries = medianCut(entries, limit);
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
    var quantized = [];
    var palettes = [];
    for (var f = 0; f < frames.length; f++) {
      var fr = frames[f];
      var data = fr && (fr.data || fr.rgba);
      if (!data || data.length < width * height * 4) throw new Error('encodeGIF: frame ' + f + ' size mismatch');
      var q = quantizeFrame(data, { transparent: transparent, maxColors: maxColors, dither: dither, width: width, height: height });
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
        notes: 'Basic export: vector layers become shape layers (even-odd holes, variable-width stroke approximation, basic transform keyframes/camera mapping); raster/rig/text/masked/filtered/blend layers are baked as embedded PNG image slices; holds map to ip/op ticks. Full tween easing graphs, non-linear camera, and editable effect stacks are not native Lottie mappings (baked into pixels where needed).'
      }
    };
  }


  /* ---------------- Audio WAV sidecar (for GIF/APNG/alpha bundles) ---------------- */
  function audioBufferToWav(buffer){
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
    const hasA = !!(scene && (scene.auD||scene.au2D||scene.au3D||((scene.fx||[]).some(c=>c&& (c.d||c.b)))||(scene._sceneScript&&scene._sceneScript.audioCues&&scene._sceneScript.audioCues.length)));
    if(!hasA || typeof OfflineAudioContext==='undefined') return null;
    const SR=48000; const fps=+(scene&&scene.fps)||12;
    const a=Math.max(0,startFrame|0); const b=Math.max(a,endFrame|0);
    let ts=0; for(let i=0;i<a && scene.frames&&scene.frames[i];i++) ts+=Math.max(1,+scene.frames[i].h||1)/fps;
    let dur=0; for(let i=a;i<=b&&scene.frames&&scene.frames[i];i++) dur+=Math.max(1,+scene.frames[i].h||1)/fps;
    if(!(dur>0)) return null;
    let sceneDur=0; for(const fr of (scene.frames||[])) sceneDur+=Math.max(1,+fr.h||1)/fps;
    const off=new OfflineAudioContext(2,Math.max(1,Math.ceil(dur*SR)),SR);
    const dec=async u=>{ try{ const bin=atob(String(u).split(',')[1]||''); const arr=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i); return await off.decodeAudioData(arr.buffer.slice(0)); }catch(_){ return null; } };
    const amix=(window.AvaAudioMix?window.AvaAudioMix.normAmix(scene.amix):null);
    const AM=window.AvaAudioMix;
    const trk=[
      {u:scene.auD,key:'d',d:scene.d1||0,vol:(scene.dv==null?100:scene.dv)/100,muted:!!scene.dm,pan:(+scene.dp||0)/100},
      {u:scene.au2D,key:'m',d:scene.d2||0,vol:(scene.mv==null?40:scene.mv)/100,muted:!!scene.mm,pan:(+scene.mpan||0)/100},
      {u:scene.au3D,key:'f',d:scene.d3||0,vol:(scene.fv==null?70:scene.fv)/100,muted:!!scene.fm,pan:(+scene.fp||0)/100}
    ];
    for(const t of trk){
      if(!t.u) continue;
      if(AM && !AM.audible(amix,t.key,t.muted)) continue;
      if(!AM && t.muted) continue;
      const buf=await dec(t.u); if(!buf) continue;
      if(AM){
        const p2=AM.plan({key:t.key,amix,muted:t.muted,vol:t.vol,delay:t.d,sourceDur:buf.duration,sceneDur,afIn:+scene.afIn||0,afOut:+scene.afOut||0});
        if(!p2.audible) continue;
        const sl=AM.slice(p2,ts,ts+dur); if(sl.silent) continue;
        const src=off.createBufferSource(); src.buffer=buf;
        const gn=off.createGain();
        for(let pi=0; pi<sl.points.length; pi++){ const pt=sl.points[pi]; const tt=Math.max(0,pt[0]); const gv=Math.max(0,+pt[1]||0); if(pi===0) gn.gain.setValueAtTime(gv,tt); else gn.gain.linearRampToValueAtTime(gv,tt); }
        src.connect(gn); let outNode=gn;
        if(off.createStereoPanner){ const pn=off.createStereoPanner(); pn.pan.value=Math.max(-1,Math.min(1,t.pan||0)); gn.connect(pn); outNode=pn; }
        outNode.connect(off.destination);
        const qSamp=(v)=>Math.round(v*SR)/SR;
        const startAt=qSamp(Math.max(0,sl.at)); const stopAt=qSamp(Math.max(startAt,sl.at+sl.dur)); const offS=qSamp(Math.max(0,sl.offset));
        if(stopAt > startAt + (1/SR)){ try{ src.start(startAt,offS); src.stop(stopAt); }catch(_){} }
        continue;
      }
      const src=off.createBufferSource(); src.buffer=buf; const gn=off.createGain();
      const st=Math.max(0,t.d-ts), en=dur; if(en<=st) continue;
      gn.gain.setValueAtTime(t.vol,st); src.connect(gn); let outNode=gn;
      if(off.createStereoPanner){ const pn=off.createStereoPanner(); pn.pan.value=Math.max(-1,Math.min(1,t.pan||0)); gn.connect(pn); outNode=pn; }
      outNode.connect(off.destination); try{ src.start(st,0); src.stop(en); }catch(_){ }
    }
    const fOn = AM ? (AM.audible(amix,'f',!!scene.fm) && scene.fxOn!==false) : (scene.fxOn!==false && !scene.fm);
    const fvol = (scene.fv==null?70:+scene.fv)/100;
    for(const c of (scene.fx||[])){
      if(!c||(!c.d&&!c.b)||!fOn) continue;
      const buf=c.b||await dec(c.d); if(!buf) continue;
      const startInScene=((+c.f||0))/fps;
      if(AM){
        const cp=AM.clipPlan({clip:c,start:startInScene,sourceDur:buf.duration,sceneDur,trackVol:fvol,trackMuted:!fOn,amix,afIn:+scene.afIn||0,afOut:+scene.afOut||0});
        if(!cp.audible) continue;
        const sl=AM.slice(cp,ts,ts+dur); if(sl.silent) continue;
        const src=off.createBufferSource();src.buffer=buf;const gn=off.createGain();
        for(let pi=0;pi<sl.points.length;pi++){const pt=sl.points[pi];const tt=Math.max(0,pt[0]);const gv=Math.max(0,+pt[1]||0);if(pi===0)gn.gain.setValueAtTime(gv,tt);else gn.gain.linearRampToValueAtTime(gv,tt)}
        src.connect(gn);let outNode=gn;if(off.createStereoPanner){const pn=off.createStereoPanner();pn.pan.value=Math.max(-1,Math.min(1,(+scene.fp||0)/100));gn.connect(pn);outNode=pn}outNode.connect(off.destination);
        const qSamp=(v)=>Math.round(v*SR)/SR;const startAt=qSamp(Math.max(0,sl.at));const stopAt=qSamp(Math.max(startAt,sl.at+sl.dur));const offS=qSamp(Math.max(0,sl.offset));
        if(stopAt>startAt+(1/SR)){try{src.start(startAt,offS);src.stop(stopAt)}catch(_){}}
      } else {
        const cDur=Math.max(0,+c.dur||buf.duration||0);const when=startInScene-ts;const st=Math.max(0,when);const en=Math.min(dur,Math.max(0,when+cDur));
        if(en>st+1e-4){const src=off.createBufferSource();src.buffer=buf;const gn=off.createGain();let cv=(c.v==null?1:+c.v);if(!Number.isFinite(cv))cv=1;if(cv>1.5)cv=cv/100;gn.gain.value=Math.max(0,cv)*fvol;src.connect(gn);gn.connect(off.destination);try{src.start(st,Math.max(0,st-when),en-st);src.stop(en)}catch(_){}}
      }
    }
    try{
      if(scene._sceneScript && scene._sceneScript.audioCues && scene._sceneScript.audioCues.length && typeof _viralScheduleCues==='function'){
        if(AM){
          const cp=AM.plan({key:'f',amix,muted:!!scene.fm,vol:fvol,delay:0,sourceDur:sceneDur,sceneDur,afIn:+scene.afIn||0,afOut:+scene.afOut||0});
          const pts=cp.audible?AM.breakpoints(cp,ts,ts+dur,1):[];
          if(pts.length){
            const cg=off.createGain(); let first=true;
            for(const pt of pts){ const tt=Math.max(0,pt[0]-ts); const gv=Math.max(0,+pt[1]||0); if(first){ cg.gain.setValueAtTime(gv,tt); first=false; } else cg.gain.linearRampToValueAtTime(gv,tt); }
            let outNode=cg; if(off.createStereoPanner){ const pn=off.createStereoPanner(); pn.pan.value=Math.max(-1,Math.min(1,(+scene.fp||0)/100)); cg.connect(pn); outNode=pn; }
            outNode.connect(off.destination);
            _viralScheduleCues(off, scene._sceneScript, -ts, ts, ts+dur, cg);
          }
        } else if(fOn){ _viralScheduleCues(off, scene._sceneScript, -ts, ts, ts+dur, off.destination); }
      }
    }catch(_){ }
    const rendered=await off.startRendering();
    return audioBufferToWav(rendered);
  }

  window.__renderSceneRangeAudioWav = renderSceneRangeAudioWav;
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
    for (var li = 0; li < L.length; li++) {
      var m = L[li];
      if (!m || !m.v || m.type === 'folder' || m.maskRole || m.guide) continue;
      if (m.type === 'mask' && m.maskRole) continue;
      if (groupHidden(li, 0)) continue;
      if (anySolo && !soloVisible(li, 0)) continue;
      var isSpecial = (m.type === 'rig' || m.type === 'bone' || m.type === 'symbol') || m._sceneScript || m._specAnim;
      var hasHeavyFx = !!(+m.blur || +m.chroma || (m.sat != null && +m.sat !== 100) || (+m.hue || 0) || (m.bri != null && +m.bri !== 100) || (m.con != null && +m.con !== 100) || m.inv || +m.glow || +m.shadow || +m.tintAmt || (isArr(m.fxStack) && m.fxStack.length) || +m.rotX || +m.rotY || +m.rotZ3d || +m.zPos || m.warp || (m.blend && m.blend !== 'source-over') || layerMasks(m).length);
      var slices = [];
      var lastImgSlice = null;
      var imageByData = {};
      for (var ix = 0; ix < ticks.length; ix++) {
        var fidx = a + ix;
        var frm = allFrames[fidx];
        if (!frm) continue;
        var slice = { ip: ticks[ix].ip, op: ticks[ix].op, sourceFrame: fidx };
        // Build transform keyframes for this layer (animated when timeline has keys).
        try {
          var tl = scene && scene.layerTimeline && scene.layerTimeline[li];
          var kfs = tl && isArr(tl.keyframes) ? tl.keyframes.slice().sort(function(a2,b2){return (+a2.f||0)-(+b2.f||0);}) : [];
          var ksL = { o:{a:0,k:round3((m.o==null?1:+m.o)*100)}, r:{a:0,k:0}, p:{a:0,k:[Wc/2,Hc/2,0]}, a:{a:0,k:[Wc/2,Hc/2,0]}, s:{a:0,k:[100,100,100]} };
          if (kfs.length > 1) {
            var pk=[], rk=[], sk=[], ok2=[];
            for (var ki=0; ki<kfs.length; ki++) {
              var kf=kfs[ki]; var tfi=Math.max(a,Math.min(b,Math.round(+kf.f||0))); var local=tfi-a; var tt=(ticks[local]?ticks[local].ip:0);
              var pr=(kf.props)||{};
              pk.push({t:tt, s:[round3((+pr.x||0)+Wc/2), round3((+pr.y||0)+Hc/2), 0], i:{x:[0.667],y:[0.667]}, o:{x:[0.333],y:[0.333]}});
              rk.push({t:tt, s:[round3(+pr.rot||0)], i:{x:[0.667],y:[0.667]}, o:{x:[0.333],y:[0.333]}});
              sk.push({t:tt, s:[round3((pr.sx==null?1:+pr.sx)*100), round3((pr.sy==null?1:+pr.sy)*100), 100], i:{x:[0.667,0.667,0.667],y:[0.667,0.667,0.667]}, o:{x:[0.333,0.333,0.333],y:[0.333,0.333,0.333]}});
              ok2.push({t:tt, s:[round3(clamp01(pr.opacity==null?(m.o==null?1:+m.o):+pr.opacity)*100)], i:{x:[0.667],y:[0.667]}, o:{x:[0.333],y:[0.333]}});
            }
            ksL.p={a:1,k:pk}; ksL.r={a:1,k:rk}; ksL.s={a:1,k:sk}; ksL.o={a:1,k:ok2};
          } else if (kfs.length === 1) {
            var pr0=(kfs[0].props)||{};
            ksL.p={a:0,k:[round3((+pr0.x||0)+Wc/2), round3((+pr0.y||0)+Hc/2), 0]};
            ksL.r={a:0,k:round3(+pr0.rot||0)};
            ksL.s={a:0,k:[round3((pr0.sx==null?1:+pr0.sx)*100), round3((pr0.sy==null?1:+pr0.sy)*100), 100]};
            ksL.o={a:0,k:round3(clamp01(pr0.opacity==null?(m.o==null?1:+m.o):+pr0.opacity)*100)};
          }
          // Apply camera as simple pan/zoom/rotation compensation (basic camera mapping).
          var cam = (typeof camAt === 'function') ? camAt(fidx) : null;
          if (cam && (cam.x||cam.y||cam.z||cam.a)) {
            // camera: x,y center, z zoom, a angle. Map to layer transform offset.
            var cz = (+cam.z||1); var ca = (+cam.a||0);
            var cdx = (Wc/2 - (+cam.x||Wc/2)) * cz;
            var cdy = (Hc/2 - (+cam.y||Hc/2)) * cz;
            if (ksL.p.a===0) { ksL.p = {a:0,k:[round3(ksL.p.k[0]+cdx), round3(ksL.p.k[1]+cdy), 0]}; }
            if (ksL.s.a===0) { ksL.s = {a:0,k:[round3(ksL.s.k[0]*cz), round3(ksL.s.k[1]*cz), 100]}; }
            if (ksL.r.a===0) { ksL.r = {a:0,k:round3(ksL.r.k + (-ca))}; }
          }
          slice.ks = ksL;
        } catch(_){ }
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
              for (var pk = 0; pk < ns.p.length; pk++) {
                var nd = ns.p[pk];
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
        slices.push(slice);
      }
      if (!slices.length) continue;
      // Merge adjacent identical image slices to keep Lottie compact.
      var merged = [];
      for (var mi = 0; mi < slices.length; mi++) {
        var cur = slices[mi], prev = merged[merged.length - 1];
        if (prev && cur.image && prev.image === cur.image && prev.op === cur.ip) {
          prev.op = cur.op;
        } else {
          merged.push(cur);
        }
      }
      layersOut.push({
        name: m.n || ('Layer ' + (li + 1)),
        index: li,
        opacity: (m.o == null ? 1 : +m.o),
        slices: merged
      });
    }
    // Apply per-slice layer opacity into layer opacity (slices from timeline opacity already in compose for raster;
    // vector slices keep base opacity from m.o).
    // Assets with p data URLs are already embedded data URLs.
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
    buildLottieFromStudio: buildLottieFromStudio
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
      var fps = +$('fps').value || 12;
      var alpha = !!($('expAlpha') && $('expAlpha').checked);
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
      var bytes = encodeGIF(list, { width: W, height: H, fps: fps, transparent: alpha, loop: 0 });
      var blob = new Blob([bytes], { type: 'image/gif' });
      var url = URL.createObjectURL(blob);
      var preview = document.createElement('img');
      preview.alt = 'Animated GIF preview';
      preview.src = url;
      preview.style.maxWidth = '100%';
      var name = 'animation-' + (si + 1) + (alpha ? '-alpha' : '') + '.gif';
      if (typeof show === 'function') show(preview, 'Animated GIF exported (' + list.length + ' frames' + (alpha ? ', 1-bit transparent' : '') + '). Dithered 256-color palette; hold timing uses accumulated GIF delays for better accuracy. GIF has no audio track — use Save audio WAV for a sidecar.', { b: blob, n: name });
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
      if (typeof show === 'function') show(div, 'Lottie export (basic): vector layers become Lottie shape layers; raster/rig/text/effects layers are embedded as per-frame PNG image slices with hold timing. Holes, variable-width strokes, masks and advanced filters are not mapped.', { b: blob, n: name });
      if (info) info.textContent = 'Lottie JSON exported (' + doc.layers.length + ' layers).';
      if (typeof flash === 'function') flash('Lottie JSON exported');
      window.__lastLottieExport = doc;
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
  root.__exportLottie = exportLottieJSON;
  root.__buildLottieFromStudio = buildLottieFromStudio;
  root.__exportExtrasMetaButton = appendMetaButton;

  function bind() {
    var gifBtn = $('exgif');
    if (gifBtn) gifBtn.onclick = exportAnimatedGIF;
    var apngBtn = $('exapng');
    if (apngBtn) apngBtn.onclick = exportAPNG;
    var alphaBtn = $('exalpha');
    if (alphaBtn) alphaBtn.onclick = exportAlphaVideoPath;
    var lottieBtn = $('exlottie');
    if (lottieBtn) lottieBtn.onclick = exportLottieJSON;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();

})(typeof globalThis !== 'undefined' ? globalThis : this);
