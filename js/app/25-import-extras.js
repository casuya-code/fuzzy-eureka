/* Import extras (Queue item 51 pass 2):
   - Real best-effort PSD parser: header, image resources, layer records (bounds, opacity,
     visibility, blend mode, names), raw/RLE-encoded layer channels and merged composite.
   - AI/EPS/PDF parser: content-stream tokenizer (Tj/TJ/hex/literal strings with escapes),
     path segment/operator counts, fonts, MediaBox dimensions, optional FlateDecode stream
     inflate for PDF-compatible AI/PDF files.
   - Unified Library importer handlers (Audio -> FX clip + audio asset library, Video -> Pose
     Capture reference, Fonts -> glyph font loader, Props/Images -> Props/Stamps, layered ->
     scene layers/text). Pure/browser helpers exposed on window.AvaImportExtras. */
(function (root) {
  'use strict';
  var VERSION = 2;
  var MAX_PSD_DIM = 12000;
  var MAX_LAYER_PIXELS = 16000000;

  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }
  function isArr(v) { return Array.isArray(v); }
  function u16(b, o) { return (b[o] << 8) | b[o + 1]; }
  function i16(b, o) { var v = u16(b, o); return v >= 0x8000 ? v - 0x10000 : v; }
  function u32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
  function i32(b, o) { return (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]; }
  function fourCC(b, o) {
    return String.fromCharCode(b[o] || 0, b[o + 1] || 0, b[o + 2] || 0, b[o + 3] || 0);
  }
  function latin1(bytes, start, end) {
    var s = '', s0 = start || 0, e = (end == null ? bytes.length : end);
    for (var i = s0; i < e; i += 8192) {
      var chunk = [];
      for (var j = i; j < Math.min(e, i + 8192); j++) chunk.push(bytes[j]);
      s += String.fromCharCode.apply(null, chunk);
    }
    return s;
  }
  function utf8(bytes, start, end) {
    try { return new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(start || 0, end == null ? bytes.length : end)); }
    catch (e) { return latin1(bytes, start, end); }
  }

  /* ---------------- PSD parser ---------------- */
  function parsePSDHeader(u8) {
    if (!u8 || u8.length < 26) throw new Error('File too small for PSD header');
    if (u8[0] !== 56 || u8[1] !== 66 || u8[2] !== 80 || u8[3] !== 83) throw new Error('Not a valid PSD file (missing 8BPS signature)');
    var ver = u16(u8, 4);
    if (ver !== 1 && ver !== 2) throw new Error('Unsupported PSD version: ' + ver);
    var channels = u16(u8, 12);
    var height = u32(u8, 14);
    var width = u32(u8, 18);
    var depth = u16(u8, 22);
    var colorMode = u16(u8, 24);
    return { version: ver, width: width, height: height, channels: channels, depth: depth, colorMode: colorMode };
  }

function bytesPerSample(depth) { return depth === 8 ? 1 : depth === 16 ? 2 : depth === 32 ? 4 : 0; }

  function readBigU64(u8, off) {
    // Safe for realistic PSD/PSB sizes (< 2^53); returns a Number.
    return u32(u8, off) * 4294967296 + u32(u8, off + 4);
  }

  function convertSamplesTo8(u8, start, count, depth) {
    var out = new Uint8ClampedArray(count);
    if (depth === 8) {
      out.set(u8.subarray(start, Math.min(u8.length, start + count)));
      return out;
    }
    if (depth === 16) {
      for (var i = 0; i < count; i++) {
        var o = start + i * 2;
        if (o + 1 >= u8.length) break;
        out[i] = (u8[o] << 8 | u8[o + 1]) >> 8;
      }
      return out;
    }
    // 32-bit PSD samples are big-endian IEEE floats.
    try {
      var dv = new DataView(u8.buffer, u8.byteOffset + start, Math.min(count * 4, u8.byteLength - start));
      for (var j = 0; j < count; j++) {
        var f = dv.getFloat32(j * 4, false);
        out[j] = Math.max(0, Math.min(255, Math.round((Number.isFinite(f) ? f : 0) * 255)));
      }
    } catch (e) { /* leave zeros on truncated buffer */ }
    return out;
  }

  function decodePackBitsBytes(u8, start, length, expectedBytes) {
    var out = new Uint8Array(Math.max(0, expectedBytes || 0));
    var oi = 0, p = start, end = Math.min(u8.length, start + length);
    while (p < end && oi < out.length) {
      var n = u8[p++];
      if (n > 127) {
        var count = 257 - n;
        if (p >= end) break;
        var val = u8[p++];
        for (var k = 0; k < count && oi < out.length; k++) out[oi++] = val;
      } else if (n > 0) {
        var lit = Math.min(n + 1, end - p, out.length - oi);
        if (lit > 0) { out.set(u8.subarray(p, p + lit), oi); oi += lit; p += lit; }
      }
    }
    return out;
  }

  /* Decode a PSD/PSB channel (raw or RLE PackBits) at depth 8/16/32 into 8-bit samples.
     `large` selects the PSB 4-byte RLE row-length table. */
  function decodePSDChannel(u8, start, channelLen, width, height, depth, logWarn, large) {
    var n = Math.max(0, width) * Math.max(0, height);
    if (!n) return new Uint8ClampedArray(0);
    if (start >= u8.length) throw new Error('PSD channel data out of range');
    var bps = bytesPerSample(depth);
    if (!bps) {
      if (logWarn) logWarn('Unsupported PSD channel depth ' + depth + '; layer skipped.');
      return null;
    }
    var comp = u16(u8, start);
    var rowBytes = width * bps;
    var totalBytes = rowBytes * height;
    if (comp === 0) {
      var avail = Math.min(totalBytes, Math.max(0, Math.min(u8.length - (start + 2), (channelLen || 0) - 2)));
      return convertSamplesTo8(u8, start + 2, Math.floor(avail / bps), depth);
    }
    if (comp === 1) {
      var rowTable = large ? 4 : 2;
      var countsStart = start + 2;
      if (countsStart + height * rowTable > u8.length) throw new Error('PSD RLE row table out of range');
      var dataPos = countsStart + height * rowTable;
      var packed = new Uint8Array(totalBytes);
      var oi = 0;
      for (var y = 0; y < height; y++) {
        var rowLen = large ? u32(u8, countsStart + y * 4) : u16(u8, countsStart + y * 2);
        var row = decodePackBitsBytes(u8, dataPos, rowLen, rowBytes);
        packed.set(row.subarray(0, Math.min(rowBytes, totalBytes - oi)), oi);
        oi += rowBytes;
        dataPos += rowLen;
        if (dataPos > u8.length) break;
      }
      return convertSamplesTo8(packed, 0, n, depth);
    }
    if (logWarn) logWarn('Unsupported PSD compression ' + comp + ' (only raw/RLE supported); layer skipped.');
    return null;
  }

  function decodePackBits(u8, start, length, expected) {
    var out = decodePackBitsBytes(u8, start, length, expected);
    return out;
  }

  function readUnicodeString(u8, start, len) {
    var end = start + len;
    if (len < 4) return '';
    var chars = u32(u8, start);
    var p = start + 4, out = '';
    for (var i = 0; i < chars && p + 2 <= end && p + 2 <= u8.length; i++, p += 2) {
      out += String.fromCharCode(u16(u8, p));
    }
    return out;
  }

  function psdBlendToCanvas(key) {
    var k = String(key || '').trim().toLowerCase();
    var map = {
      norm: 'source-over', pass: 'source-over', over: 'source-over',
      mul: 'multiply', scrn: 'screen', dark: 'darken', lite: 'lighten',
      diff: 'difference', dodge: 'color-dodge', burn: 'color-burn',
      hard: 'hard-light', soft: 'soft-light', excl: 'exclusion',
      hue: 'hue', sat: 'saturation', colr: 'color', lum: 'luminosity'
    };
    return map[k] || 'source-over';
  }

  var ADJUSTMENT_KEYS = {
    blnc: true, blwh: true, brit: true, bris: true, curv: true, expA: true, hue2: true,
    hue: true, levl: true, mixr: true, selc: true, shad: true, thrs: true, vibA: true, vstk: true
  };

  /* Attach decoded PSD channels to conventional color slots based on the document color mode. */
  function mapPsdChannels(rec, raw, colorMode, hasAlphaChannelId) {
    var ch = { r: null, g: null, b: null, c: null, m: null, y: null, k: null, l: null, av: null, bv: null, a: null };
    if (colorMode === 1) {
      ch.r = raw[0] || null; ch.g = ch.r; ch.b = ch.r;
      ch.a = raw[-1] || raw[1] || null;
    } else if (colorMode === 4) {
      ch.c = raw[0] || null; ch.m = raw[1] || null; ch.y = raw[2] || null; ch.k = raw[3] || null;
      ch.a = raw[-1] || raw[4] || null;
    } else if (colorMode === 9) {
      ch.l = raw[0] || null; ch.av = raw[1] || null; ch.bv = raw[2] || null;
      ch.a = raw[-1] || raw[3] || null;
    } else {
      ch.r = raw[0] || null; ch.g = raw[1] || null; ch.b = raw[2] || null;
      ch.a = raw[-1] || raw[3] || null;
    }
    return ch;
  }

  function hasAnyColorChannel(rec) {
    var c = rec.channels || {};
    return !!(c.r || c.g || c.b || c.c || c.m || c.y || c.k || c.l);
  }

  /* Apply a layer mask channel to the layer's alpha when the mask rectangle matches layer bounds. */
  function applyLayerMask(rec) {
    if (!rec.mask) return;
    if (!rec.channels.a) {
      rec.channels.a = new Uint8Array(rec.width * rec.height);
      for (var fill = 0; fill < rec.channels.a.length; fill++) rec.channels.a[fill] = 255;
    }
    if (!rec.mask || rec.mask.length !== rec.width * rec.height) return;
    for (var i = 0; i < rec.channels.a.length; i++) {
      rec.channels.a[i] = Math.round(rec.channels.a[i] * (rec.mask[i] / 255));
    }
  }

  /* PSD clipping masks: a clipped layer (clipping != 0) takes its transparency from the nearest
     non-clipped base layer below it. Bounds may differ; pixels are mapped between rectangles. */
  function applyClippingGroups(records) {
    for (var i = 0; i < records.length; i++) {
      var L = records[i];
      if (!L.clipping || !L.width || !L.height || !hasAnyColorChannel(L)) continue;
      var base = null;
      for (var j = i - 1; j >= 0; j--) {
        var B = records[j];
        if (!B.clipping && B.visible !== false && B.width > 0 && B.height > 0 && hasAnyColorChannel(B)) { base = B; break; }
      }
      if (!base) continue;
      if (!L.channels.a) {
        L.channels.a = new Uint8Array(L.width * L.height);
        for (var fill = 0; fill < L.channels.a.length; fill++) L.channels.a[fill] = 255;
      }
      var bx0 = Math.max(L.left, base.left), by0 = Math.max(L.top, base.top);
      var bx1 = Math.min(L.right, base.right), by1 = Math.min(L.bottom, base.bottom);
      for (var y = 0; y < L.height; y++) {
        var gy = L.top + y;
        for (var x = 0; x < L.width; x++) {
          var gx = L.left + x;
          var idx = y * L.width + x;
          if (gx < bx0 || gx >= bx1 || gy < by0 || gy >= by1) { L.channels.a[idx] = 0; continue; }
          var ba = base.channels && base.channels.a;
          if (ba) {
            var bIdx = (gy - base.top) * base.width + (gx - base.left);
            L.channels.a[idx] = Math.round(L.channels.a[idx] * (ba[bIdx] / 255));
          }
        }
      }
    }
  }

  /* Parse a PSD/PSB buffer into pure metadata + decoded 8-bit channel arrays.
     Supports RGB, grayscale, CMYK and Lab color modes, 8/16/32-bit depth, PSD and PSB
     layer trees, raw/RLE channels, masks and clipping groups. Never touches the DOM. */
  function parsePSD(u8) {
    if (u8 instanceof ArrayBuffer) u8 = new Uint8Array(u8);
    if (!(u8 instanceof Uint8Array)) throw new Error('PSD data must be a byte buffer');
    var header = parsePSDHeader(u8);
    var large = header.version === 2;
    var out = {
      header: header, version: header.version,
      width: header.width, height: header.height,
      colorMode: header.colorMode, depth: header.depth, channels: header.channels,
      layers: [], composite: null, warnings: [], layerCount: 0, hasComposite: false,
      hasLayers: false, resources: [], psb: large
    };
    if (header.width > MAX_PSD_DIM || header.height > MAX_PSD_DIM) {
      out.warnings.push('PSD dimensions exceed ' + MAX_PSD_DIM + 'px cap; import may be incomplete.');
    }
    var warningSet = {};
    function warn(msg) { if (!warningSet[msg]) { warningSet[msg] = true; out.warnings.push(msg); } }
    var pos = 26;
    try {
      if (pos + 4 > u8.length) throw new Error('truncated colour mode section');
      var cmLen = u32(u8, pos); pos += 4 + cmLen;
      if (pos + 4 > u8.length) throw new Error('truncated image resources section');
      var resLen = u32(u8, pos); pos += 4;
      var resEnd = Math.min(u8.length, pos + resLen);
      // Scan image resource blocks for resolution info (optional metadata only).
      var rp = pos;
      var resGuard = 0;
      while (rp + 12 <= resEnd && resGuard++ < 128) {
        var resSig = fourCC(u8, rp);
        if (resSig !== '8BIM' && resSig !== '8B64') break;
        var resId = u16(u8, rp + 4);
        var nameLenR = u8[rp + 6];
        var np = rp + 7 + nameLenR + 1;
        if ((nameLenR + 1) % 2) np++;
        if (np + 4 > resEnd) break;
        var dataLenR = u32(u8, np);
        var dataStartR = np + 4;
        if (resId === 1005 && dataLenR >= 16 && dataStartR + 16 <= resEnd) {
          out.resources.push({ id: 1005, hRes: u32(u8, dataStartR) / 65536, vRes: u32(u8, dataStartR + 8) / 65536 });
        } else if (resId !== 1005) {
          out.resources.push({ id: resId, length: dataLenR });
        }
        rp = dataStartR + dataLenR + (dataLenR % 2);
      }
      pos = resEnd;

      var lmEnd = -1;
      var chRecordSize = large ? 10 : 6;
      if (large) {
        if (pos + 8 > u8.length) throw new Error('truncated layer/mask section header');
        var lmLen64 = readBigU64(u8, pos); pos += 8;
        lmEnd = Math.min(u8.length, pos + lmLen64);
      } else {
        if (pos + 4 > u8.length) throw new Error('truncated layer/mask section header');
        var lmLen = u32(u8, pos); pos += 4;
        lmEnd = Math.min(u8.length, pos + lmLen);
      }
      if (lmEnd > pos) {
        var liStart = pos;
        var liLen = large ? (liStart + 8 <= lmEnd ? readBigU64(u8, liStart) : 0) : (liStart + 4 <= lmEnd ? u32(u8, liStart) : 0);
        var liHeaderSize = large ? 8 : 4;
        pos = liStart + liHeaderSize;
        var liEnd = Math.min(lmEnd, pos + liLen);
        if (liLen >= 2 && pos + 2 <= liEnd) {
          var rawCount = i16(u8, pos); pos += 2;
          var count = Math.abs(rawCount);
          out.mergedAlpha = rawCount < 0;
          out.layerCount = count;
          if (count > 200) { warn('PSD layer count ' + count + ' exceeds 200; extra layers ignored.'); count = 200; }
          var records = [];
          for (var li = 0; li < count && pos + 16 <= liEnd; li++) {
            try {
              var top = i32(u8, pos), left = i32(u8, pos + 4), bottom = i32(u8, pos + 8), right = i32(u8, pos + 12);
              pos += 16;
              var nCh = u16(u8, pos); pos += 2;
              var chInfo = [];
              for (var ci = 0; ci < nCh; ci++) {
                var chId = i16(u8, pos);
                var chLen = large ? readBigU64(u8, pos + 2) : u32(u8, pos + 2);
                chInfo.push({ id: chId, length: chLen });
                pos += chRecordSize;
              }
              var sig = fourCC(u8, pos); pos += 4;
              var blendKey = fourCC(u8, pos); pos += 4;
              var opacityByte = u8[pos++];
              var clipping = u8[pos++];
              var flags = u8[pos++];
              pos++; // filler
              var extraLen = u32(u8, pos); pos += 4;
              var extraEnd = Math.min(liEnd, pos + extraLen);
              var ep = pos;
              var maskInfo = null;
              if (ep + 4 <= extraEnd) {
                var maskLen = u32(u8, ep); ep += 4;
                if (maskLen >= 18 && ep + 18 <= extraEnd) {
                  maskInfo = {
                    top: i32(u8, ep), left: i32(u8, ep + 4), bottom: i32(u8, ep + 8), right: i32(u8, ep + 12),
                    defaultColor: u8[ep + 16], flags: u8[ep + 17]
                  };
                }
                ep += maskLen;
              }
              if (ep + 4 <= extraEnd) { var rangesLen = u32(u8, ep); ep += 4 + rangesLen; }
              var pname = '';
              if (ep < extraEnd) {
                var nameLen = u8[ep]; ep++;
                pname = latin1(u8, ep, Math.min(extraEnd, ep + nameLen));
                ep += nameLen;
                var pad = (4 - ((1 + nameLen) % 4)) % 4;
                ep += pad;
              }
              var unicodeName = '';
              var smartObject = false;
              var adjustment = false;
              var fillLayer = false;
              while (ep + 12 <= extraEnd) {
                var bSig = fourCC(u8, ep); ep += 4;
                if (bSig !== '8BIM' && bSig !== '8B64') break;
                var bKey = fourCC(u8, ep); ep += 4;
                var bLen = large ? readBigU64(u8, ep) : u32(u8, ep); ep += large ? 8 : 4;
                var bEnd = Math.min(extraEnd, ep + bLen);
                if (bKey === 'luni') unicodeName = readUnicodeString(u8, ep, Math.min(bLen, bEnd - ep));
                if (bKey === 'lsct' || bKey === 'lsdk') {
                  var secType = u32(u8, ep);
                  if (secType === 1 || secType === 2) { flags = flags | 0x02; }
                }
                if (bKey === 'SoLd' || bKey === 'SoLE' || bKey === 'PlLd') smartObject = true;
                if (ADJUSTMENT_KEYS[bKey]) adjustment = true;
                if (bKey === 'SoCo' || bKey === 'GdFl' || bKey === 'PtFl') fillLayer = true;
                ep = bEnd + (bLen % 2);
              }
              pos = extraEnd;
              records.push({
                top: top, left: left, bottom: bottom, right: right,
                width: Math.max(0, right - left), height: Math.max(0, bottom - top),
                opacity: Math.max(0, Math.min(1, opacityByte / 255)),
                visible: !(flags & 0x02), flags: flags, clipping: clipping,
                maskInfo: maskInfo, mask: null, channelsRaw: {},
                blendKey: blendKey, blend: psdBlendToCanvas(blendKey),
                name: unicodeName || pname || ('Layer ' + (li + 1)),
                smartObject: smartObject, adjustment: adjustment || (!hasAnyColorChannel({ channels: {} }) && fillLayer),
                channelsInfo: chInfo, channels: {}
              });
            } catch (recErr) {
              warn('PSD layer record parse warning: ' + recErr.message);
              break;
            }
          }
          // Channel image data follows all records.
          for (var r = 0; r < records.length; r++) {
            var rec = records[r];
            for (var c = 0; c < rec.channelsInfo.length; c++) {
              var info = rec.channelsInfo[c];
              if (pos + 2 > u8.length) break;
              var len = info.length;
              if (pos + len > u8.length) { warn('PSD channel data truncated for layer "' + rec.name + '".'); len = Math.max(0, u8.length - pos); }
              var cw = rec.width, ch = rec.height;
              if (info.id === -2 && rec.maskInfo && rec.maskInfo.right > rec.maskInfo.left && rec.maskInfo.bottom > rec.maskInfo.top) {
                cw = rec.maskInfo.right - rec.maskInfo.left;
                ch = rec.maskInfo.bottom - rec.maskInfo.top;
              }
              if (info.id !== -3 && cw > 0 && ch > 0 && cw * ch <= MAX_LAYER_PIXELS) {
                try {
                  var chData = decodePSDChannel(u8, pos, len, cw, ch, header.depth, warn, large);
                  if (chData) {
                    if (info.id === -2) rec.mask = chData;
                    else if (info.id === -3) { /* real user mask skipped */ }
                    else rec.channelsRaw[info.id] = chData;
                  }
                } catch (chErr) { warn('PSD channel decode warning: ' + chErr.message); }
              } else if (cw * ch > MAX_LAYER_PIXELS) {
                warn('PSD layer "' + rec.name + '" exceeds pixel cap; skipped.');
                break;
              }
              pos += len;
            }
            rec.channels = mapPsdChannels(rec, rec.channelsRaw, header.colorMode, true);
            // Apply mask only when its rectangle matches the layer rectangle.
            if (rec.mask && rec.maskInfo) {
              var mw = rec.maskInfo.right - rec.maskInfo.left, mh = rec.maskInfo.bottom - rec.maskInfo.top;
              if (rec.maskInfo.left === rec.left && rec.maskInfo.top === rec.top && mw === rec.width && mh === rec.height) {
                applyLayerMask(rec);
              } else {
                warn('PSD mask on "' + rec.name + '" has offset bounds and was ignored.');
              }
            }
          }
          if (records.length) {
            applyClippingGroups(records);
            var adjCount = 0;
            var smartCount = 0;
            for (var rr = 0; rr < records.length; rr++) {
              var R = records[rr];
              if (R.smartObject) smartCount++;
              if (R.width > 0 && R.height > 0 && hasAnyColorChannel(R)) out.layers.push(R);
              else if (R.width === 0 || R.height === 0 || !hasAnyColorChannel(R)) {
                if (R.rawCount === undefined && !R.adjustment) R.adjustment = true;
                if (R.adjustment) adjCount++;
                if (R.width === 0 || R.height === 0) out.layers.push(R);
              }
            }
            if (adjCount) warn((adjCount) + ' adjustment/fill layer(s) have no raster pixels and were not rendered; flatten them in Photoshop for pixel-perfect import.');
            if (smartCount) warn(smartCount + ' smart object layer(s) use embedded preview pixels where available; linked source files are not resolved.');
            out.hasLayers = out.layers.some(function (L) { return L.width > 0 && L.height > 0 && hasAnyColorChannel(L); });
          }
        }
        // Merged composite image starts at the end of the layer/mask section.
        pos = lmEnd;
      } else if (lmEnd < 0) {
        // No layer/mask section (already at composite start).
        pos = pos;
      }
      // Composite image data (after layer/mask section).
      if (pos >= 0 && pos + 2 <= u8.length && header.width > 0 && header.height > 0 && header.width * header.height <= MAX_LAYER_PIXELS) {
        var compType = u16(u8, pos);
        var compStart = pos + 2;
        var pixelCount = header.width * header.height;
        var bpsComp = bytesPerSample(header.depth) || 1;
        var compRaw = {};
        var wantChannels = header.channels;
        var cpos = compStart;
        var compRowBytes = header.width * bpsComp;
        for (var cc = 0; cc < wantChannels; cc++) {
          if (cpos >= u8.length) break;
          if (compType === 0) {
            var cArr = convertSamplesTo8(u8, cpos, pixelCount, header.depth);
            compRaw[cc] = cArr;
            cpos += pixelCount * bpsComp;
          } else if (compType === 1) {
            var rowTable = large ? 4 : 2;
            var countsBytes = header.height * rowTable;
            var rp2 = cpos + countsBytes;
            var packed = new Uint8Array(compRowBytes * header.height);
            var oi2 = 0;
            for (var yy = 0; yy < header.height; yy++) {
              var rl = large ? u32(u8, cpos + yy * 4) : u16(u8, cpos + yy * 2);
              var rd = decodePackBitsBytes(u8, rp2, rl, compRowBytes);
              packed.set(rd.subarray(0, Math.min(compRowBytes, packed.length - oi2)), oi2);
              oi2 += compRowBytes; rp2 += rl;
            }
            compRaw[cc] = convertSamplesTo8(packed, 0, pixelCount, header.depth);
            cpos = rp2;
          } else { warn('Unsupported PSD composite compression ' + compType + '.'); break; }
        }
        if (compRaw[0]) {
          var compRec = { channelsRaw: compRaw };
          var compCh = mapPsdChannels(compRec, compRaw, header.colorMode, true);
          out.composite = {
            width: header.width, height: header.height, colorMode: header.colorMode, channels: compCh
          };
          out.hasComposite = true;
        }
      }
    } catch (err) {
      warn('PSD structure warning: ' + err.message);
    }
    if (header.depth !== 8 && header.depth !== 16 && header.depth !== 32) warn('PSD depth ' + header.depth + ' is not supported (8/16/32-bit required).');
    if ([1, 3, 4, 9].indexOf(header.colorMode) < 0) warn('PSD colour mode ' + header.colorMode + ' is not supported (RGB/grayscale/CMYK/Lab supported).');
    return out;
  }

  function labToRgb8(l8, a8, b8) {
    var L = (l8 / 255) * 100;
    var a = a8 - 128, b = b8 - 128;
    var fy = (L + 16) / 116;
    var fx = fy + a / 500;
    var fz = fy - b / 200;
    function finv(t) { var d = 6 / 29; return t > d ? t * t * t : 3 * d * d * (t - 4 / 29); }
    var X = 0.96422 * finv(fx), Y = 1.0 * finv(fy), Z = 0.82521 * finv(fz);
    // XYZ (D50) -> sRGB (D65) matrix
    var xr = X * 0.9555766 + Y * -0.0230393 + Z * 0.0631636;
    var yr = X * -0.0282895 + Y * 1.0099416 + Z * 0.0210077;
    var zr = X * 0.0122982 + Y * -0.0204830 + Z * 1.3299098;
    function gamma(u) {
      u = Math.max(0, Math.min(1, u));
      u = u <= 0.0031308 ? 12.92 * u : 1.055 * Math.pow(u, 1 / 2.4) - 0.055;
      return Math.round(Math.max(0, Math.min(255, u * 255)));
    }
    return [gamma(xr * 3.2404542 + yr * -1.5371385 + zr * -0.4985314),
            gamma(xr * -0.9692660 + yr * 1.8760108 + zr * 0.0415560),
            gamma(xr * 0.0556434 + yr * -0.2040259 + zr * 1.0572252)];
  }

  function rgbaFromChannels(width, height, channels, colorMode, useAlpha) {
    var n = width * height;
    var rgba = new Uint8ClampedArray(n * 4);
    var r = channels.r, g = channels.g, b = channels.b, a = channels.a;
    var cC = channels.c, cM = channels.m, cY = channels.y, cK = channels.k;
    var cL = channels.l, cA = channels.av, cB = channels.bv;
    for (var i = 0; i < n; i++) {
      var o = i * 4;
      if (colorMode === 1) {
        var gv = r ? r[i] : 0;
        rgba[o] = gv; rgba[o + 1] = gv; rgba[o + 2] = gv;
      } else if (colorMode === 4) {
        var cc = (cC ? cC[i] : 0) / 255, mm = (cM ? cM[i] : 0) / 255;
        var yy2 = (cY ? cY[i] : 0) / 255, kk = (cK ? cK[i] : 0) / 255;
        rgba[o] = Math.round(255 * (1 - cc) * (1 - kk));
        rgba[o + 1] = Math.round(255 * (1 - mm) * (1 - kk));
        rgba[o + 2] = Math.round(255 * (1 - yy2) * (1 - kk));
      } else if (colorMode === 9) {
        var rgb = labToRgb8(cL ? cL[i] : 0, cA ? cA[i] : 128, cB ? cB[i] : 128);
        rgba[o] = rgb[0]; rgba[o + 1] = rgb[1]; rgba[o + 2] = rgb[2];
      } else {
        rgba[o] = r ? r[i] : 0;
        rgba[o + 1] = g ? g[i] : (r ? r[i] : 0);
        rgba[o + 2] = b ? b[i] : (r ? r[i] : 0);
      }
      rgba[o + 3] = (useAlpha && a) ? a[i] : 255;
    }
    return rgba;
  }

  function makeRasterLayerFromChannels(name, width, height, channels, opts) {
    opts = opts || {};
    if (!width || !height) return null;
    var cv = document.createElement('canvas');
    cv.width = width; cv.height = height;
    var ctx = cv.getContext('2d');
    if (!ctx) return null;
    var rgba = rgbaFromChannels(width, height, channels, opts.colorMode || 3, opts.useAlpha !== false);
    try {
      var img = ctx.createImageData(width, height);
      img.data.set(rgba);
      ctx.putImageData(img, 0, 0);
    } catch (e) {
      // Fallback: draw placeholder when ImageData is unavailable.
      ctx.fillStyle = '#888'; ctx.fillRect(0, 0, width, height);
    }
    return {
      name: name, type: 'raster', opacity: opts.opacity != null ? opts.opacity : 1,
      blend: opts.blend || 'source-over', visible: opts.visible !== false,
      width: width, height: height, bounds: opts.bounds || { top: 0, left: 0, bottom: height, right: width },
      dataUrl: cv.toDataURL('image/png')
    };
  }

  function renderPSDLayers(parsed) {
    var layers = [];
    var header = parsed.header;
    var warned = 0;
    for (var i = 0; i < parsed.layers.length; i++) {
      var L = parsed.layers[i];
      if (!L.width || !L.height) continue;
      if (!L.visible) continue; // hidden PSD layers are skipped rather than imported as blank layers
      if (!hasAnyColorChannel(L)) continue;
      var raster = makeRasterLayerFromChannels(L.name, L.width, L.height, L.channels, {
        colorMode: header.colorMode, opacity: L.opacity, blend: L.blend,
        useAlpha: true, bounds: { top: L.top, left: L.left, bottom: L.bottom, right: L.right }
      });
      if (raster) {
        raster.psdBlendKey = L.blendKey;
        raster.clipping = L.clipping;
        raster.psdBounds = { top: L.top, left: L.left, bottom: L.bottom, right: L.right };
        layers.push(raster);
      } else if (warned++ < 3) parsed.warnings.push('Could not render PSD layer "' + L.name + '".');
    }
    if (!layers.length && parsed.composite) {
      var C = parsed.composite;
      var comp = makeRasterLayerFromChannels('PSD Composite', C.width, C.height, C.channels, {
        colorMode: header.colorMode, opacity: 1, blend: 'source-over',
        useAlpha: header.channels >= 4 || (header.colorMode === 1 && header.channels >= 2) || (header.colorMode === 4 && header.channels >= 5),
        bounds: { top: 0, left: 0, bottom: C.height, right: C.width }
      });
      if (comp) layers.push(comp);
    }
    return layers;
  }

  /* ---------------- AI/EPS/PDF parser ---------------- */
function decodePdfLiteral(bytesStr) {
    var out = '';
    for (var i = 0; i < bytesStr.length; i++) {
      var c = bytesStr[i];
      if (c !== '\\') { out += c; continue; }
      i++;
      if (i >= bytesStr.length) break;
      var e = bytesStr[i];
      if (e === 'n') out += '\n';
      else if (e === 'r') out += '\r';
      else if (e === 't') out += '\t';
      else if (e === 'b') out += '\b';
      else if (e === 'f') out += '\f';
      else if (e === '(' || e === ')' || e === '\\') out += e;
      else if (e === '\r') { if (bytesStr[i + 1] === '\n') i++; }
      else if (e === '\n') { /* line continuation */ }
      else if (e >= '0' && e <= '7') {
        var oct = e;
        for (var k = 0; k < 2 && i + 1 < bytesStr.length && bytesStr[i + 1] >= '0' && bytesStr[i + 1] <= '7'; k++) oct += bytesStr[++i];
        out += String.fromCharCode(parseInt(oct, 8) & 255);
      } else out += e;
    }
    return out;
  }

  function decodePdfHex(hexStr) {
    var h = hexStr.replace(/[^0-9a-fA-F]/g, '');
    if (h.length % 2) h += '0';
    var bytes = [];
    for (var i = 0; i < h.length; i += 2) bytes.push(parseInt(h.substr(i, 2), 16));
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      var u = '';
      for (var j = 2; j + 1 < bytes.length; j += 2) u += String.fromCharCode((bytes[j] << 8) | bytes[j + 1]);
      return u;
    }
    return latin1(bytes);
  }

  function hexToUnicode(hex) {
    var h = String(hex || '').replace(/[^0-9a-fA-F]/g, '');
    if (h.length % 2) h += '0';
    if (h.length >= 4) {
      var out = '';
      for (var i = 0; i + 3 < h.length; i += 4) {
        var code = parseInt(h.substr(i, 4), 16);
        if (!(code >= 0xD800 && code <= 0xDBFF && i + 7 < h.length)) {
          out += String.fromCharCode(code);
        } else {
          // surrogate pair in UTF-16BE
          out += String.fromCharCode(code, parseInt(h.substr(i + 4, 4), 16));
          i += 4;
        }
      }
      return out;
    }
    if (h.length === 2) return String.fromCharCode(parseInt(h, 16));
    return h;
  }

  /* Parse a PDF ToUnicode CMap (bfchar + bfrange) into a code->Unicode map. */
  function parseToUnicodeCMap(text) {
    var map = {}, maxKey = 0;
    text = String(text || '');
    function addCode(codeHex, uni) {
      var key = codeHex.toUpperCase();
      if (!key || uni == null) return;
      map[key] = uni;
      if (key.length > maxKey) maxKey = key.length;
    }
    var bfcharRe = /beginbfchar([\s\S]*?)endbfchar/g, m;
    while ((m = bfcharRe.exec(text)) !== null) {
      var pairRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g, p;
      while ((p = pairRe.exec(m[1])) !== null) addCode(p[1], hexToUnicode(p[2]));
    }
    var bfrangeRe = /beginbfrange([\s\S]*?)endbfrange/g;
    while ((m = bfrangeRe.exec(text)) !== null) {
      var body = m[1];
      var rangeRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]+)>|\[([\s\S]*?)\])/g, rr;
      while ((rr = rangeRe.exec(body)) !== null) {
        var startHex = rr[1], endHex = rr[2];
        var len = Math.max(startHex.length, endHex.length);
        var start = parseInt(startHex, 16), end = parseInt(endHex, 16);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || end - start > 4096) continue;
        var list = [];
        if (rr[3] != null) {
          var dstStart = parseInt(rr[3], 16);
          for (var k = 0; k <= end - start; k++) list.push((dstStart + k).toString(16).padStart(rr[3].length, '0'));
        } else if (rr[4] != null) {
          var arrRe = /<([0-9a-fA-F]+)>/g, am;
          while ((am = arrRe.exec(rr[4])) !== null) list.push(am[1]);
        }
        for (var idx = 0; idx <= end - start; idx++) {
          var code = (start + idx).toString(16).padStart(len, '0');
          if (idx < list.length) addCode(code, hexToUnicode(list[idx]));
        }
      }
    }
    return { map: map, keyLen: maxKey > 2 ? 2 : 1 };
  }

  function applyPdfCharMap(rawBytes, cmap) {
    if (!cmap || !cmap.map || !rawBytes || !rawBytes.length) return null;
    var keyLen = cmap.keyLen > 1 ? 2 : 1;
    var out = '', i = 0, mappedAny = false;
    while (i < rawBytes.length) {
      var codeKey = null;
      if (keyLen === 2 && i + 1 < rawBytes.length) {
        var k2 = (rawBytes[i].toString(16).padStart(2, '0') + rawBytes[i + 1].toString(16).padStart(2, '0')).toUpperCase();
        if (cmap.map[k2] != null) { codeKey = k2; }
      }
      if (codeKey == null) {
        var k1 = rawBytes[i].toString(16).padStart(2, '0').toUpperCase();
        if (cmap.map[k1] != null) codeKey = k1;
      }
      if (codeKey != null) {
        out += cmap.map[codeKey];
        mappedAny = true;
        i += codeKey.length / 2;
      } else {
        if (keyLen === 2 && i + 1 < rawBytes.length) {
          out += String.fromCharCode((rawBytes[i] << 8) | rawBytes[i + 1]);
          i += 2;
        } else {
          out += String.fromCharCode(rawBytes[i]);
          i++;
        }
      }
    }
    return mappedAny ? out : null;
  }

  function pdfColorToHex(vals) {
    function cl(v) { return Math.max(0, Math.min(255, Math.round((+v || 0) * 255))); }
    if (vals.length === 1) { var g = cl(vals[0]); return '#' + [g, g, g].map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
    if (vals.length === 3) return '#' + vals.map(function (v) { return cl(v).toString(16).padStart(2, '0'); }).join('');
    if (vals.length === 4) {
      var c = vals[0], m = vals[1], y = vals[2], k = vals[3];
      return '#' + [cl((1 - c) * (1 - k)), cl((1 - m) * (1 - k)), cl((1 - y) * (1 - k))].map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    }
    return '#16202b';
  }

  function tokenizePdfContent(text) {
    var tokens = [], i = 0, len = text.length, guard = 0;
    while (i < len && guard++ < 2000000) {
      var c = text[i];
      if (c === '%') { while (i < len && text[i] !== '\n' && text[i] !== '\r') i++; continue; }
      if (c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0') { i++; continue; }
      if (c === '(') {
        var depth = 1, start = ++i;
        while (i < len && depth > 0) {
          if (text[i] === '\\') { i += 2; continue; }
          if (text[i] === '(') depth++;
          else if (text[i] === ')') depth--;
          if (depth > 0) i++;
        }
        var litDecoded = decodePdfLiteral(text.slice(start, i));
        var litRaw = [];
        for (var lk = 0; lk < litDecoded.length; lk++) litRaw.push(litDecoded.charCodeAt(lk) & 255);
        tokens.push({ t: 'str', v: litDecoded, raw: litRaw });
        i++;
        continue;
      }
      if (c === '<' && text[i + 1] !== '<') {
        var hs = ++i;
        while (i < len && text[i] !== '>') i++;
        var hexSrc = text.slice(hs, i);
        var hclean = hexSrc.replace(/[^0-9a-fA-F]/g, '');
        if (hclean.length % 2) hclean += '0';
        var hraw = [];
        for (var hb = 0; hb < hclean.length; hb += 2) hraw.push(parseInt(hclean.substr(hb, 2), 16));
        tokens.push({ t: 'str', v: decodePdfHex(hexSrc), raw: hraw });
        i++;
        continue;
      }
      if (c === '<' && text[i + 1] === '<') { i += 2; tokens.push({ t: 'word', v: '<<' }); continue; }
      if (c === '>' && text[i + 1] === '>') { i += 2; tokens.push({ t: 'word', v: '>>' }); continue; }
      if (c === '[' || c === ']') { tokens.push({ t: 'word', v: c }); i++; continue; }
      var ws = i;
      while (i < len && !/[\s\[\]\(\)<>{}%]/.test(text[i])) i++;
      if (i === ws) { i++; continue; }
      tokens.push({ t: 'word', v: text.slice(ws, i) });
    }
    return tokens;
  }

  function parseAIOrPDFText(text, opts) {
    text = String(text == null ? '' : text);
    opts = opts || {};
    var lines = text.split(/\r?\n/);
    var tokens = tokenizePdfContent(text);
    var cmap = opts.charMap || null;
    if (cmap && cmap.map) {
      for (var mt = 0; mt < tokens.length; mt++) {
        var mtk = tokens[mt];
        if (mtk.t !== 'str') continue;
        var mapped = applyPdfCharMap(mtk.raw, cmap);
        if (mapped != null) mtk.v = mapped;
      }
    }
    var textItems = [], textRuns = [], pathCount = 0, paintOps = 0, fonts = [], fontSet = {}, imageCount = 0;
    var curX = 0, curY = 0, lineX = 0, lineY = 0, curFont = '', fontSize = 32;
    var vectorPaths = [], paintStack = [];
    var curPath = null, cPt = [0, 0], cStart = [0, 0];
    var fillColor = '#16202b', strokeColor = '#16202b', curLineWidth = 1;
    var titleM = /\/Title\s*\(([^)]*)\)/.exec(text);
    var mediaBox = null;
    var mbM = /\/MediaBox\s*\[\s*([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s+([\d.\-]+)\s*\]/.exec(text);
    if (mbM) {
      var mw = Math.abs(parseFloat(mbM[3]) - parseFloat(mbM[1])) || 0;
      var mh = Math.abs(parseFloat(mbM[4]) - parseFloat(mbM[2])) || 0;
      if (mw > 0 && mh > 0) mediaBox = { width: mw, height: mh };
    }
    function addFont(name) {
      if (!name) return;
      var clean = String(name).replace(/^\//, '').replace(/^.*\+/, '');
      if (clean && !fontSet[clean]) { fontSet[clean] = true; fonts.push(clean); }
    }
    function pushText(str) {
      if (str == null) return;
      var s = String(str);
      if (!s.length || textItems.length >= 500) return;
      textItems.push(s);
      textRuns.push({ text: s, x: curX, y: curY, font: curFont || '', size: fontSize || 32 });
    }
    function prevWord(idx, back) {
      for (var j = idx - 1; j >= 0 && j >= idx - (back || 6); j--) if (tokens[j].t === 'word') return tokens[j].v;
      return '';
    }
    function prevNumbers(idx, maxLook) {
      var out = [];
      for (var j = idx - 1; j >= 0 && j >= idx - (maxLook || 8) && out.length < 12; j--) {
        var v = tokens[j].v;
        if (tokens[j].t === 'word' && /^[-+]?\d*\.?\d+$/.test(v)) out.push(parseFloat(v));
        else if (tokens[j].t === 'word' && !/^[-+]?\d*\.?\d+$/.test(v) && v !== ']' && v !== '[') break;
      }
      return out;
    }
    function prevFontName(idx) {
      for (var j = idx - 1; j >= 0 && j >= idx - 4; j--) {
        if (tokens[j].t === 'word' && tokens[j].v[0] === '/') return tokens[j].v;
      }
      return '';
    }
    function ensureSubpath() {
      if (!curPath) curPath = { subpaths: [] };
      if (!curPath.subpaths.length) curPath.subpaths.push({ points: [[cPt[0], cPt[1]]], closed: false });
      return curPath.subpaths[curPath.subpaths.length - 1];
    }
    function lineTo(x, y) {
      if (!curPath) { curPath = { subpaths: [] }; curPath.subpaths.push({ points: [[cPt[0], cPt[1]]], closed: false }); }
      else if (!curPath.subpaths.length) curPath.subpaths.push({ points: [[cPt[0], cPt[1]]], closed: false });
      var sp = curPath.subpaths[curPath.subpaths.length - 1];
      sp.points.push([x, y]);
      cPt = [x, y];
    }
    function flattenCubic(p0, c1, c2, p3, steps) {
      steps = steps || 10;
      var pts = [];
      for (var t = 1; t <= steps; t++) {
        var u = t / steps, v = 1 - u;
        pts.push([
          v * v * v * p0[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * p3[0],
          v * v * v * p0[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * p3[1]
        ]);
      }
      return pts;
    }
    function emitPath(stroke, fill, closeFirst) {
      if (!curPath || !curPath.subpaths.length) { curPath = null; return; }
      var subs = curPath.subpaths;
      if (closeFirst && subs.length) subs[subs.length - 1].closed = true;
      if (vectorPaths.length < 900) {
        for (var s = 0; s < subs.length; s++) {
          var sp2 = subs[s];
          if (!sp2.points || sp2.points.length < 2) continue;
          vectorPaths.push({
            points: sp2.points.map(function (pt) { return [Math.round(pt[0] * 100) / 100, Math.round(pt[1] * 100) / 100]; }),
            closed: !!sp2.closed, fill: !!fill, stroke: !!stroke,
            fillColor: fillColor, strokeColor: strokeColor, lineWidth: curLineWidth
          });
          if (vectorPaths.length >= 900) break;
        }
      }
      curPath = null;
    }
    for (var i = 0; i < tokens.length; i++) {
      var tk = tokens[i];
      if (tk.t !== 'word') continue;
      var op = tk.v;
      if (op === 'Tj' || op === "'" || op === '"') {
        // Find the nearest string before the operator.
        var found = null;
        for (var b = i - 1; b >= 0 && b >= i - 4; b--) {
          if (tokens[b].t === 'str') { found = tokens[b].v; break; }
          if (tokens[b].t === 'word' && tokens[b].v !== ']' && tokens[b].v !== '[') {
            if (!/^[-+]?\d*\.?\d+$/.test(tokens[b].v)) break;
          }
        }
        if (found != null) pushText(found);
      } else if (op === 'TJ') {
        // Concatenate strings in the nearest preceding [ ... ] array.
        var close = i - 1;
        while (close >= 0 && tokens[close].v !== ']') close--;
        var open = close - 1;
        while (open >= 0 && tokens[open].v !== '[') open--;
        if (open >= 0) {
          var parts = '';
          for (var a = open + 1; a < close; a++) {
            if (tokens[a].t === 'str') parts += tokens[a].v;
          }
          if (parts) pushText(parts);
        }
      } else if (op === 'Tf') {
        var fn = prevFontName(i);
        if (fn) { addFont(fn); curFont = fn.replace(/^\//, '').replace(/^.*\+/, ''); }
        var numsTf = prevNumbers(i, 3);
        if (numsTf.length && numsTf[0] > 0) fontSize = Math.round(numsTf[0]);
      } else if (op === 'Td' || op === 'TD') {
        var numsTd = prevNumbers(i, 3);
        if (numsTd.length >= 2) { lineX += numsTd[1]; curX = lineX; lineY += numsTd[0]; curY = lineY; }
      } else if (op === 'Tm') {
        var numsTm = prevNumbers(i, 7);
        if (numsTm.length >= 6) { lineX = numsTm[1]; curX = lineX; lineY = numsTm[0]; curY = lineY; }
      } else if (op === 'BT') {
        curX = 0; curY = 0; lineX = 0; lineY = 0;
      } else if (op === 'm' || op === 'l' || op === 'c' || op === 'v' || op === 'y' || op === 're' || op === 'h') {
        pathCount++;
        if (op === 'm') {
          var nm2 = prevNumbers(i, 2);
          if (nm2.length >= 2) {
            cPt = [nm2[1], nm2[0]]; cStart = [cPt[0], cPt[1]];
            if (!curPath) curPath = { subpaths: [] };
            curPath.subpaths.push({ points: [[cPt[0], cPt[1]]], closed: false });
          }
        } else if (op === 'l') {
          var nl = prevNumbers(i, 2);
          if (nl.length >= 2) lineTo(nl[1], nl[0]);
        } else if (op === 're') {
          var nr = prevNumbers(i, 4);
          if (nr.length >= 4) {
            var rx = nr[3], ry = nr[2], rw = nr[1], rh = nr[0];
            if (!curPath) curPath = { subpaths: [] };
            curPath.subpaths.push({ points: [[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]], closed: true });
            cPt = [rx, ry]; cStart = [rx, ry];
          }
        } else if (op === 'h') {
          if (curPath && curPath.subpaths.length) curPath.subpaths[curPath.subpaths.length - 1].closed = true;
          cPt = [cStart[0], cStart[1]];
        } else if (op === 'c' || op === 'v' || op === 'y') {
          var nn = prevNumbers(i, op === 'c' ? 6 : 4);
          var endPt = null, c1 = null, c2 = null;
          if (op === 'c' && nn.length >= 6) {
            c1 = [nn[5], nn[4]]; c2 = [nn[3], nn[2]]; endPt = [nn[1], nn[0]];
          } else if (op === 'v' && nn.length >= 4) {
            c1 = [cPt[0], cPt[1]]; c2 = [nn[3], nn[2]]; endPt = [nn[1], nn[0]];
          } else if (op === 'y' && nn.length >= 4) {
            c1 = [nn[3], nn[2]]; endPt = [nn[1], nn[0]]; c2 = [endPt[0], endPt[1]];
          }
          if (endPt) {
            var flat = flattenCubic(cPt, c1, c2, endPt, 10);
            if (!curPath) { curPath = { subpaths: [] }; curPath.subpaths.push({ points: [[cPt[0], cPt[1]]], closed: false }); }
            else if (!curPath.subpaths.length) curPath.subpaths.push({ points: [[cPt[0], cPt[1]]], closed: false });
            var sp = curPath.subpaths[curPath.subpaths.length - 1];
            for (var fp = 0; fp < flat.length; fp++) sp.points.push(flat[fp]);
            cPt = [endPt[0], endPt[1]];
          }
        }
      } else if (op === 'S' || op === 's' || op === 'f' || op === 'F' || op === 'f*' || op === 'B' || op === 'B*' || op === 'b' || op === 'b*') {
        paintOps++;
        var isStroke = op === 'S' || op === 's' || op === 'B' || op === 'B*' || op === 'b' || op === 'b*';
        var isFill = op !== 'S' && op !== 's';
        emitPath(isStroke, isFill, op === 's' || op === 'b' || op === 'b*');
      } else if (op === 'n') {
        curPath = null;
      } else if (op === 'rg' || op === 'RG') {
        var nc = prevNumbers(i, 4);
        if (nc.length >= 3) { var hex = pdfColorToHex([nc[2], nc[1], nc[0]]); if (op === 'rg') fillColor = hex; else strokeColor = hex; }
      } else if (op === 'g' || op === 'G') {
        var ng = prevNumbers(i, 2);
        if (ng.length >= 1) { var gh = pdfColorToHex([ng[0]]); if (op === 'g') fillColor = gh; else strokeColor = gh; }
      } else if (op === 'k' || op === 'K') {
        var nk = prevNumbers(i, 5);
        if (nk.length >= 4) { var kh = pdfColorToHex([nk[3], nk[2], nk[1], nk[0]]); if (op === 'k') fillColor = kh; else strokeColor = kh; }
      } else if (op === 'w') {
        var nw = prevNumbers(i, 2);
        if (nw.length >= 1 && nw[0] > 0) curLineWidth = nw[0];
      } else if (op === 'q') {
        if (paintStack.length < 64) paintStack.push({ fillColor: fillColor, strokeColor: strokeColor, lineWidth: curLineWidth });
      } else if (op === 'Q') {
        var st = paintStack.pop();
        if (st) { fillColor = st.fillColor; strokeColor = st.strokeColor; curLineWidth = st.lineWidth; }
      } else if (op === 'Do') {
        var nm = prevWord(i, 1);
        if (nm && nm[0] === '/' && /im|img|image/i.test(nm)) imageCount++;
      } else if (op === 'BI') {
        imageCount++;
      }
    }
    // Legacy line-based fallback for very short EPS text snippets without token-friendly layout.
    if (!textItems.length) {
      for (var li = 0; li < lines.length; li++) {
        var tm = /\(([^)]+)\)\s*(?:Tj|show|S)\b/.exec(lines[li]);
        if (tm) addTextSimple(tm[1]);
        var hm = /<([0-9a-fA-F]{4,})>\s*Tj\b/.exec(lines[li]);
        if (hm) addTextSimple(decodePdfHex(hm[1]));
      }
    }
    function addTextSimple(s) {
      if (!s || textItems.length >= 500) return;
      textItems.push(s);
      textRuns.push({ text: s, x: 0, y: 0, font: '', size: 32 });
    }
    return {
      textItems: textItems, textRuns: textRuns, pathCount: pathCount, pathSegments: pathCount,
      paintOps: paintOps, fonts: fonts, imageCount: imageCount,
      vectorPaths: vectorPaths, pathShapes: vectorPaths.length,
      title: titleM ? decodePdfLiteral(titleM[1]) : '', mediaBox: mediaBox,
      lineCount: lines.length
    };
  }

  async function inflateBytes(u8) {
    if (typeof DecompressionStream === 'undefined' || typeof Blob === 'undefined') return null;
    try {
      var ds = new DecompressionStream('deflate');
      var stream = new Blob([u8]).stream().pipeThrough(ds);
      var reader = stream.getReader();
      var chunks = [], total = 0;
      while (true) {
        var r = await reader.read();
        if (r.done) break;
        if (r.value) {
          total += r.value.length;
          if (total > 8 * 1024 * 1024) { try { await reader.cancel(); } catch (e) {} break; }
          chunks.push(r.value);
        }
      }
      var out = new Uint8Array(total), off = 0;
      for (var i = 0; i < chunks.length; i++) { out.set(chunks[i], off); off += chunks[i].length; }
      return out;
    } catch (e) { return null; }
  }

  /* Best-effort PDF stream text extraction (FlateDecode / uncompressed) plus ToUnicode CMaps. */
  async function extractPDFText(u8) {
    var raw = latin1(u8);
    var extra = [], clean = [], inflated = 0, streams = 0, cmapCount = 0;
    var mergedMap = {}, cmapKeyLen = 0;
    function mergeCMap(cmapText) {
      var parsed = parseToUnicodeCMap(cmapText);
      var keys = Object.keys(parsed.map);
      if (!keys.length) return;
      cmapCount++;
      for (var i = 0; i < keys.length; i++) {
        mergedMap[keys[i]] = parsed.map[keys[i]];
        if (keys[i].length > cmapKeyLen) cmapKeyLen = keys[i].length;
      }
    }
    var re = /stream\r?\n/g, m;
    var lastCut = 0;
    while ((m = re.exec(raw)) !== null && streams < 80) {
      var sStart = m.index + m[0].length;
      var sEnd = raw.indexOf('endstream', sStart);
      if (sEnd < 0) break;
      streams++;
      var dictStart = Math.max(0, m.index - 600);
      var dict = raw.slice(dictStart, m.index);
      var isFlate = /\/FlateDecode\b/.test(dict);
      if (isFlate) {
        clean.push(raw.slice(lastCut, sStart));
        lastCut = sEnd;
        var bytes = u8.subarray(sStart, sEnd);
        var bEnd = bytes.length;
        if (bEnd > 0 && bytes[bEnd - 1] === 10) bEnd--;
        if (bEnd > 0 && bytes[bEnd - 1] === 13) bEnd--;
        var inf = await inflateBytes(bytes.subarray(0, bEnd));
        if (inf) {
          var infText = latin1(inf);
          extra.push(infText);
          inflated++;
          if (/beginbfchar|beginbfrange/.test(infText)) mergeCMap(infText);
        }
      } else if (/beginbfchar|beginbfrange/.test(raw.slice(sStart, Math.min(sEnd, sStart + 20000)))) {
        mergeCMap(raw.slice(sStart, sEnd));
      }
      re.lastIndex = sEnd + 9;
    }
    clean.push(raw.slice(lastCut));
    var toUnicode = cmapCount ? { map: mergedMap, keyLen: cmapKeyLen > 2 ? 2 : 1 } : null;
    return {
      text: clean.join('') + '\n' + extra.join('\n'), inflatedStreams: inflated, streams: streams,
      toUnicode: toUnicode, cmapCount: cmapCount
    };
  }

  function decodeBytesText(u8) {
    // PDF/AI/EPS content is often Latin-1/binary; decode as UTF-8 when valid, else Latin-1.
    try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); }
    catch (e) { return latin1(u8); }
  }

  async function importLayeredFile(fileOrBuffer, filename) {
    var name = filename || (fileOrBuffer && fileOrBuffer.name) || 'imported_file.psd';
    var ext = name.split('.').pop().toLowerCase();
    var u8 = null;
    if (fileOrBuffer instanceof ArrayBuffer) u8 = new Uint8Array(fileOrBuffer);
    else if (fileOrBuffer instanceof Uint8Array) u8 = fileOrBuffer;
    else if (fileOrBuffer && typeof fileOrBuffer.arrayBuffer === 'function') {
      u8 = new Uint8Array(await fileOrBuffer.arrayBuffer());
    } else if (fileOrBuffer && fileOrBuffer.data) {
      u8 = fileOrBuffer.data;
    }
    var result = {
      filename: name,
      format: ext,
      warning: 'Best-effort compatibility import: PSD/AI/PDF artwork is decoded where possible; complex masks, adjustments, smart objects, fonts or blend modes may need manual redraw or a flattened PNG/JPG import.',
      layers: [],
      textObjects: []
    };

    if (ext === 'psd' || ext === 'psb') {
      try {
        var parsed = parsePSD(u8);
        var header = parsed.header;
        result.width = header.width;
        result.height = header.height;
        result.colorMode = header.colorMode;
        result.depth = header.depth;
        var rendered = renderPSDLayers(parsed);
        if (rendered.length) {
          result.layers = rendered;
          result.psd = {
            version: parsed.version, layerCount: parsed.layerCount, importedLayers: rendered.length,
            hasComposite: parsed.hasComposite, mergedAlpha: !!parsed.mergedAlpha, warnings: parsed.warnings.slice()
          };
          if (parsed.warnings.length) result.warning += ' Notes: ' + parsed.warnings.join(' ');
          return result;
        }
        if (parsed.warnings.length) result.warning += ' Notes: ' + parsed.warnings.join(' ');
      } catch (err) {
        result.warning += ' (PSD parse warning: ' + err.message + '.)';
      }
      // Fallback placeholder preview when pixel data cannot be decoded.
      try {
        var cv2 = document.createElement('canvas');
        var hw = result.width || 960, hh = result.height || 540;
        var fit = Math.min(1, 960 / Math.max(1, hw), 540 / Math.max(1, hh));
        cv2.width = Math.max(1, Math.round(hw * fit)); cv2.height = Math.max(1, Math.round(hh * fit));
        var cx2 = cv2.getContext('2d');
        cx2.fillStyle = '#f0f4f8'; cx2.fillRect(0, 0, cv2.width, cv2.height);
        cx2.fillStyle = '#16202b'; cx2.font = '18px system-ui, sans-serif';
        cx2.fillText('PSD import preview (pixels unavailable): ' + name, 24, 48);
        cx2.font = '14px system-ui, sans-serif';
        cx2.fillStyle = '#596779';
        cx2.fillText((result.width || '?') + ' × ' + (result.height || '?') + ' · layers: ' + (result.psd && result.psd.layerCount || 0), 24, 76);
        result.layers.push({ name: name + ' (PSD preview fallback)', type: 'raster', opacity: 1, blend: 'source-over', width: cv2.width, height: cv2.height, dataUrl: cv2.toDataURL('image/png') });
      } catch (e2) { result.layers.push({ name: name + ' (PSD fallback)', type: 'raster', opacity: 1, blend: 'source-over' }); }
      result.layers.push({ name: 'PSD Background Layer', type: 'raster', opacity: 1, blend: 'source-over', dataUrl: result.layers[0] && result.layers[0].dataUrl });
    } else if (ext === 'ai' || ext === 'eps' || ext === 'pdf') {
      try {
        var rawInfo = decodeBytesText(u8);
        var combinedText = rawInfo;
        var streamInfo = null;
        if (ext === 'pdf' || /%PDF-/.test(rawInfo.slice(0, 16)) || /\bstream\r?\n/.test(rawInfo)) {
          streamInfo = await extractPDFText(u8);
          combinedText = streamInfo.text;
        }
        var aiInfo = parseAIOrPDFText(combinedText, { charMap: streamInfo && streamInfo.toUnicode });
        aiInfo.inflatedStreams = streamInfo ? streamInfo.inflatedStreams : 0;
        aiInfo.streams = streamInfo ? streamInfo.streams : 0;
        aiInfo.cmapCount = streamInfo ? streamInfo.cmapCount : 0;
        result.aiInfo = aiInfo;
        result.vectorPaths = aiInfo.vectorPaths || [];
        if (aiInfo.mediaBox) { result.width = aiInfo.mediaBox.width; result.height = aiInfo.mediaBox.height; }
        if (aiInfo.inflatedStreams > 0) result.warning += ' Decoded ' + aiInfo.inflatedStreams + ' compressed PDF stream(s).';
        if (aiInfo.cmapCount > 0) result.warning += ' Applied ' + aiInfo.cmapCount + ' ToUnicode CMap(s) for embedded font text.';
        var cw = Math.max(320, Math.min(1600, Math.round(result.width || 960)));
        var ch = Math.max(180, Math.min(1000, Math.round(result.height || 540)));
        var cv3 = document.createElement('canvas');
        cv3.width = cw; cv3.height = ch;
        var cx3 = cv3.getContext('2d');
        cx3.fillStyle = '#ffffff'; cx3.fillRect(0, 0, cw, ch);
        var hasVectorArt = result.vectorPaths.length > 0;
        if (hasVectorArt) {
          var docW = result.width || 960, docH = result.height || 540;
          var sx = cw / Math.max(1, docW), sy = ch / Math.max(1, docH);
          for (var vi = 0; vi < result.vectorPaths.length; vi++) {
            var vp = result.vectorPaths[vi];
            if (!vp.points || vp.points.length < 2) continue;
            cx3.beginPath();
            for (var vj = 0; vj < vp.points.length; vj++) {
              var vx = vp.points[vj][0] * sx, vy = ch - vp.points[vj][1] * sy;
              if (vj === 0) cx3.moveTo(vx, vy); else cx3.lineTo(vx, vy);
            }
            if (vp.closed) cx3.closePath();
            if (vp.fill) { cx3.fillStyle = vp.fillColor || '#16202b'; cx3.fill(); }
            if (vp.stroke) {
              cx3.strokeStyle = vp.strokeColor || '#16202b';
              cx3.lineWidth = Math.max(0.5, (vp.lineWidth || 1) * ((sx + sy) / 2));
              cx3.lineJoin = 'round'; cx3.lineCap = 'round'; cx3.stroke();
            }
          }
        } else {
          cx3.fillStyle = '#3e9fe8'; cx3.font = '22px system-ui, sans-serif';
          cx3.fillText('Adobe Illustrator Import: ' + name, 40, 50);
          cx3.fillStyle = '#555'; cx3.font = '14px system-ui, sans-serif';
          cx3.fillText('Extracted text blocks: ' + aiInfo.textItems.length + ' · Vector paths: ~' + aiInfo.pathCount + (aiInfo.fonts.length ? ' · Fonts: ' + aiInfo.fonts.slice(0, 4).join(', ') : ''), 40, 85);
          var previewLines = aiInfo.textItems.slice(0, 6);
          for (var pi = 0; pi < previewLines.length; pi++) {
            var line = previewLines[pi];
            if (line.length > 72) line = line.slice(0, 69) + '...';
            cx3.fillText(line, 40, 120 + pi * 26);
          }
        }
        result.layers.push({
          name: 'AI Layer (' + name + ')', type: 'raster', opacity: 1, blend: 'source-over',
          width: cw, height: ch, dataUrl: cv3.toDataURL('image/png'),
          vectorSource: hasVectorArt, vectorCount: result.vectorPaths.length
        });
        var runs = aiInfo.textRuns || [];
        var scaleX = 960 / Math.max(1, result.width || 960), scaleY = 540 / Math.max(1, result.height || 540);
        for (var ti = 0; ti < aiInfo.textItems.length && ti < 120; ti++) {
          var run = runs[ti] || {};
          var rawX = Number.isFinite(run.x) && run.x !== 0 ? run.x * scaleX : 100;
          var rawY = Number.isFinite(run.y) && run.y !== 0 ? (result.height ? (result.height - run.y) * scaleY : run.y) : (160 + ti * 30);
          result.textObjects.push({
            text: String(aiInfo.textItems[ti]),
            x: Math.max(0, Math.min(900, rawX)),
            y: Math.max(20, Math.min(520, rawY)),
            size: Math.max(10, Math.min(96, run.size || 32)),
            font: run.font || '',
            color: '#16202b'
          });
        }
      } catch (err) {
        result.warning += ' (AI parse warning: ' + err.message + ')';
        result.layers.push({ name: name + ' (AI fallback)', type: 'raster', opacity: 1, blend: 'source-over' });
      }
    } else {
      throw new Error('Unsupported layered format: .' + ext + ' (expected .psd, .psb, .ai, .eps, .pdf)');
    }
    return result;
  }

  /* ---------------- Unified Library Importer ---------------- */
  function loadImageElement(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); res(im); };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Could not decode image: ' + ((file && file.name) || 'image'))); };
      im.src = url;
    });
  }

  function readDataUrl(file) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result || '')); };
      r.onerror = function () { rej(new Error('Could not read file: ' + ((file && file.name) || 'file'))); };
      r.readAsDataURL(file);
    });
  }

  async function importAssetIntoLibrary(file, category) {
    if (!file) return null;
    var name = file.name || 'asset';
    var ext = name.split('.').pop().toLowerCase();
    var cat = category || (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].indexOf(ext) >= 0 ? 'audio' :
              ['mp4', 'webm', 'mov', 'avi', 'mkv'].indexOf(ext) >= 0 ? 'video' :
              ['ttf', 'otf', 'woff', 'woff2'].indexOf(ext) >= 0 ? 'fonts' :
              ['psd', 'psb', 'ai', 'eps', 'pdf'].indexOf(ext) >= 0 ? 'layered' : 'props');

    if (cat === 'audio') {
      var dataUrl = await readDataUrl(file);
      var decoded = null;
      try { decoded = (typeof decBuf === 'function') ? await decBuf(dataUrl) : null; } catch (e) { decoded = null; }
      if (typeof FX === 'undefined' || typeof cur === 'undefined') throw new Error('Audio import is unavailable in this view');
      var libAsset = null;
      if (typeof window.__audioLibAuto === 'function') {
        try {
          libAsset = await window.__audioLibAuto(name, dataUrl, {
            kind: 'import', mime: file.type || '', size: file.size || 0,
            dur: decoded ? decoded.duration : 0
          });
        } catch (e) { libAsset = null; }
      }
      var clip = { n: name, f: cur.f, d: dataUrl, b: decoded || null, v: 1, dur: decoded ? decoded.duration : 0, aId: libAsset ? libAsset.id : undefined };
      FX.push(clip);
      if (typeof fxUI === 'function') fxUI();
      if (typeof buildTL === 'function') buildTL();
      return { category: 'audio', item: clip, asset: libAsset, libraryId: libAsset ? libAsset.id : null };
    }
    if (cat === 'video') {
      var pc = window.__poseCapture;
      if (pc && typeof pc.loadVideoFile === 'function') {
        try {
          if (typeof pc.open === 'function') pc.open();
          pc.loadVideoFile(file);
          return { category: 'video', item: { name: name, size: file.size || 0, type: file.type || '' }, routedTo: 'pose-capture', note: 'Opened in Pose Capture as reference video.' };
        } catch (e) { /* fall through to error */ }
      }
      throw new Error('Video layers are not supported; use Pose Capture > Upload video/image for video reference.');
    }
    if (cat === 'fonts') {
      if (typeof window.__loadGlyphFontFromFile !== 'function') throw new Error('Font loader is unavailable');
      await window.__loadGlyphFontFromFile(file);
      var fam = (typeof window.__glyphFontFamily === 'function' && window.__glyphFontFamily()) || '';
      var fontItem = { name: name, filename: name, family: fam };
      if (fam && typeof document !== 'undefined') {
        var selEl = document.getElementById('txtFont');
        if (selEl) {
          var hasOpt = false;
          for (var oi = 0; oi < selEl.options.length; oi++) { if (selEl.options[oi].value === fam) { hasOpt = true; break; } }
          if (!hasOpt) {
            var opt = document.createElement('option');
            opt.value = fam;
            opt.textContent = 'Embedded: ' + (name.length > 16 ? name.slice(0, 13) + '...' : name);
            selEl.appendChild(opt);
          }
          selEl.value = fam;
        }
      }
      return { category: 'fonts', item: fontItem };
    }
    if (cat === 'layered') {
      var layeredRes = await importLayeredFile(file, name);
      return { category: 'layered', item: layeredRes };
    }
    // Default: props / images. Store a canvas (not an Image element) so project save can serialize it.
    var imgEl = await loadImageElement(file);
    var iw = imgEl.naturalWidth || imgEl.width || 64, ih = imgEl.naturalHeight || imgEl.height || 64;
    var k = Math.min(1, 1024 / Math.max(iw, ih));
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(iw * k));
    cv.height = Math.max(1, Math.round(ih * k));
    cv.getContext('2d').drawImage(imgEl, 0, 0, cv.width, cv.height);
    var propItem = { n: name.replace(/\.[^/.]+$/, ''), c: cv, builtin: 0, size: file.size };
    if (typeof PROPS !== 'undefined' && Array.isArray(PROPS)) {
      PROPS.push(propItem);
      if (typeof PSEL !== 'undefined' && PSEL < 0) PSEL = PROPS.length - 1;
      if (typeof propUI === 'function') propUI();
    }
    return { category: 'props', item: propItem };
  }

  var api = {
    VERSION: VERSION,
    parsePSDHeader: parsePSDHeader,
    decodePackBits: decodePackBits,
    parsePSD: parsePSD,
    renderPSDLayers: renderPSDLayers,
    parseAIOrPDFText: parseAIOrPDFText,
    parseToUnicodeCMap: parseToUnicodeCMap,
    rgbaFromChannels: rgbaFromChannels,
    extractPDFText: extractPDFText,
    importLayeredFile: importLayeredFile,
    importAssetIntoLibrary: importAssetIntoLibrary
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaImportExtras = api;

  /* ---------------- browser wiring ---------------- */
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  function $(id) { return document.getElementById(id); }

  async function handleImportExtrasFiles(files) {
    files = files ? [].slice.call(files) : [];
    if (!files.length) return { imported: 0, warnings: [] };
    if (window.__procBlock && window.__procBlock()) return { imported: 0, warnings: [] };
    if (typeof busy !== 'undefined' && busy) { if (typeof flash === 'function') flash('Busy - try importing again in a moment'); return { imported: 0, warnings: [] }; }
    var importedCount = 0;
    var lastWarning = '';
    var bloatNotes = [];
    var videoNotes = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var ext = f.name.split('.').pop().toLowerCase();
      try {
        if (['psd', 'psb', 'ai', 'eps', 'pdf'].indexOf(ext) >= 0) {
          var res = await importLayeredFile(f, f.name);
          lastWarning = res.warning;
          // Add imported layers into the active scene (preserving PSD document bounds/placement).
          if (res.layers && res.layers.length && typeof LM !== 'undefined' && typeof frames !== 'undefined') {
            var docW = res.width || W, docH = res.height || H;
            var fitScale = Math.min(W / Math.max(1, docW), H / Math.max(1, docH));
            var fitOx = (W - docW * fitScale) / 2, fitOy = (H - docH * fitScale) / 2;
            for (var lj = 0; lj < res.layers.length; lj++) {
              var lyr = res.layers[lj];
              var img = lyr.dataUrl ? await new Promise(function (res2, rej2) {
                var im = new Image();
                im.onload = function () { res2(im); };
                im.onerror = rej2;
                im.src = lyr.dataUrl;
              }) : null;
              var newLayer = {
                n: lyr.name || ('Layer ' + (LM.length + 1)),
                v: lyr.visible !== false ? 1 : 0,
                o: lyr.opacity != null ? lyr.opacity : 1,
                blend: lyr.blend || 'source-over',
                blur: 0, chroma: 0, sat: 100, hue: 0, bri: 100, con: 100, depth: 1
              };
              var vectorShapes = null;
              if (lyr.vectorSource && res.vectorPaths && res.vectorPaths.length) {
                var vDocW = res.width || W, vDocH = res.height || H;
                var vScaleX = W / Math.max(1, vDocW), vScaleY = H / Math.max(1, vDocH);
                vectorShapes = res.vectorPaths.map(function (vp) {
                  var sh = {
                    p: (vp.points || []).map(function (pt) { return [pt[0] * vScaleX, H - pt[1] * vScaleY]; }),
                    c: vp.strokeColor || '#16202b',
                    w: Math.max(1, (vp.lineWidth || 1) * ((vScaleX + vScaleY) / 2)),
                    closed: !!vp.closed
                  };
                  if (vp.fill) sh.fill = vp.fillColor || vp.strokeColor || '#16202b';
                  return sh;
                }).filter(function (sh) { return sh.p.length >= 2; });
                if (!vectorShapes.length) vectorShapes = null;
              }
              var layerIdx = LM.length;
              if (typeof window.__timelineLayerRemap === 'function') window.__timelineLayerRemap(layerIdx, 1);
              LM.push(newLayer);
              frames.forEach(function (fr, fi) {
                var canvas = document.createElement('canvas');
                canvas.width = W; canvas.height = H;
                if (fi === cur.f && img && !vectorShapes) {
                  var cx = canvas.getContext('2d');
                  if (lyr.bounds && lyr.width && lyr.height) {
                    cx.drawImage(img,
                      fitOx + lyr.bounds.left * fitScale, fitOy + lyr.bounds.top * fitScale,
                      lyr.width * fitScale, lyr.height * fitScale);
                  } else {
                    cx.drawImage(img, 0, 0, W, H);
                  }
                }
                fr.c.push(canvas);
                if (fi === cur.f && vectorShapes) {
                  if (!fr.v) fr.v = {};
                  fr.v[layerIdx] = JSON.parse(JSON.stringify(vectorShapes));
                }
              });
            }
            cur.l = LM.length - 1;
          }
          // Add text objects if present.
          if (res.textObjects && res.textObjects.length && typeof frames !== 'undefined' && frames[cur.f]) {
            if (!frames[cur.f].txt) frames[cur.f].txt = [];
            res.textObjects.forEach(function (to) {
              frames[cur.f].txt.push({
                id: 'txt_' + Math.random().toString(36).slice(2, 7),
                text: to.text, x: to.x, y: to.y, size: to.size || 32, fill: to.color || '#16202b', align: 'left', font: to.font || 'system-ui'
              });
            });
          }
          importedCount++;
        } else {
          var assetRes = await importAssetIntoLibrary(f);
          if (assetRes) {
            importedCount++;
            if (assetRes.category === 'video' || assetRes.routedTo === 'pose-capture') {
              videoNotes.push(assetRes.item && assetRes.item.name || f.name);
            }
            if (typeof window.__largeAssetNote === 'function' && (assetRes.category === 'audio' || assetRes.category === 'props')) {
              var note = window.__largeAssetNote(assetRes.category === 'audio' ? 'audio' : 'image', f.size);
              if (note && bloatNotes.indexOf(note) < 0) bloatNotes.push(note);
            }
          }
        }
      } catch (err) {
        console.error(err);
        if (typeof flash === 'function') flash('Import failed for ' + f.name + ': ' + err.message);
      }
    }
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    if (typeof buildLY === 'function') buildLY();
    if (typeof propUI === 'function') propUI();
    if (importedCount > 0) {
      var msg = 'Imported ' + importedCount + ' asset(s) / layered file(s).';
      if (videoNotes.length) msg += ' Video opened in Pose Capture: ' + videoNotes.join(', ') + '.';
      if (lastWarning) msg += ' Note: ' + lastWarning;
      if (bloatNotes.length) msg += ' Size warning: ' + bloatNotes.join(' ');
      if (typeof show === 'function') {
        var d = document.createElement('div'); d.textContent = msg;
        show(d, 'Import Extras Complete', null);
      }
      if (typeof flash === 'function') flash('Import completed (' + importedCount + ' items)' + (bloatNotes.length ? ' - ' + bloatNotes[0] : ''));
    }
    return { imported: importedCount, warning: lastWarning, video: videoNotes };
  }

  async function handleImportExtrasInput(e) {
    var files = e && e.target && e.target.files ? [].slice.call(e.target.files) : [];
    e.target.value = '';
    return handleImportExtrasFiles(files);
  }

  window.__importExtrasHandleFiles = handleImportExtrasFiles;
  window.__importExtrasHandleInput = handleImportExtrasInput;

  function bind() {
    var impBtn = $('importExtrasBtn');
    var impInput = $('importExtrasInput');
    if (impBtn && impInput) {
      impBtn.onclick = function () { impInput.click(); };
      impInput.onchange = handleImportExtrasInput;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();

})(typeof globalThis !== 'undefined' ? globalThis : this);
