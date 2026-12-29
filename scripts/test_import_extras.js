/* Node unit tests for Import extras (Queue 51 pass 2) */
const assert = require('assert');
const zlib = require('zlib');
const I = require('../js/app/25-import-extras.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}

function be16(v) { return [(v >> 8) & 255, v & 255]; }
function be32(v) { return [(v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255]; }
function str(s) { return Array.from(Buffer.from(s, 'latin1')); }

/* Build a synthetic PSD: RGB 8-bit, 6x4. Two visible layers + one hidden layer,
   layer A raw channels (3x2), layer B RLE channels (4x3) with Unicode name,
   plus a merged raw composite. */
function buildPSD() {
  const W = 6, H = 4;
  const layerDefs = [
    { name: 'Red Block', ch: [255, 0, 0, 128], w: 3, h: 2, top: 0, left: 0, opacity: 128, blend: 'norm', flags: 0, rle: false, unicode: false },
    { name: 'Blue Layer', unicodeName: 'Blue \u00c9', ch: [10, 20, 240, 200], w: 4, h: 3, top: 1, left: 1, opacity: 255, blend: 'mul ', flags: 0, rle: true, unicode: true },
    { name: 'Hidden Guide', ch: [9, 9, 9, 9], w: 1, h: 1, top: 0, left: 0, opacity: 255, blend: 'norm', flags: 0x02, rle: false, unicode: false }
  ];

  function channelData(def, chIndex) {
    const n = def.w * def.h;
    const val = def.ch[chIndex];
    if (!def.rle) {
      const out = [0, 0, ...new Array(n).fill(val)];
      return out;
    }
    // RLE: compression=1, per-row 2-byte lengths, each row PackBits literal/run.
    const rows = [];
    for (let y = 0; y < def.h; y++) {
      // encode a uniform row val as a PackBits run (if n<=128)
      const run = [257 - def.w, val];
      rows.push(run);
    }
    const out = [0, 1];
    rows.forEach(r => out.push(...be16(r.length)));
    rows.forEach(r => out.push(...r));
    return out;
  }

  const records = layerDefs.map(function (def) {
    const chIds = [-1, 0, 1, 2];
    const chDatas = chIds.map(function (id, ci) {
      if (id === -1) return channelData(def, 3);
      if (id === 0) return channelData(def, 0);
      if (id === 1) return channelData(def, 1);
      return channelData(def, 2);
    });
    return { def, chIds, chDatas };
  });

  let body = [];
  body.push(...be16(layerDefs.length));
  records.forEach(function (rec) {
    const d = rec.def;
    body.push(...be32(d.top), ...be32(d.left), ...be32(d.top + d.h), ...be32(d.left + d.w));
    body.push(...be16(rec.chIds.length));
    rec.chIds.forEach(function (id, ci) {
      body.push(...be16(id), ...be32(rec.chDatas[ci].length));
    });
    body.push(...str('8BIM'), ...str(d.blend));
    body.push(d.opacity & 255, 0, d.flags & 255, 0);
    // extra: mask len 0, ranges len 0, pascal name, optional luni block
    const nBytes = str(d.name);
    let namePart = [nBytes.length, ...nBytes];
    while (namePart.length % 4) namePart.push(0);
    const extra = [0, 0, 0, 0, 0, 0, 0, 0, ...namePart];
    if (d.unicode) {
      const u = d.unicodeName || d.name;
      const uBytes = [];
      for (let i = 0; i < u.length; i++) uBytes.push(...be16(u.charCodeAt(i)));
      const luniData = [...be32(u.length), ...uBytes];
      const block = [...str('8BIM'), ...str('luni'), ...be32(luniData.length), ...luniData];
      // luni block length includes padding to even (already even for UTF-16)
      if (block.length % 2) block.push(0);
      extra.push(...block);
    }
    body.push(...be32(extra.length), ...extra);
  });
  // channel image data for all layers/channels
  records.forEach(function (rec) {
    rec.chDatas.forEach(function (cd) { body.push(...cd); });
  });
  const layerInfoLen = body.length;
  const layerMaskSection = [...be32(layerInfoLen), ...body, ...be32(0)];
  const out = [];
  out.push(...str('8BPS'), ...be16(1), 0, 0, 0, 0, 0, 0);
  out.push(...be16(3), ...be32(H), ...be32(W), ...be16(8), ...be16(3)); // RGB
  out.push(...be32(0)); // color mode data
  out.push(...be32(0)); // image resources
  out.push(...be32(layerMaskSection.length), ...layerMaskSection);
  // merged composite: raw RGB planes
  out.push(...be16(0));
  out.push(...new Array(W * H).fill(10));   // R
  out.push(...new Array(W * H).fill(200));  // G
  out.push(...new Array(W * H).fill(30));   // B
  return new Uint8Array(out);
}

test('module exports pass-2 API', () => {
  assert.strictEqual(I.VERSION, 2);
  for (const fn of ['parsePSDHeader', 'decodePackBits', 'parsePSD', 'renderPSDLayers', 'parseAIOrPDFText', 'extractPDFText', 'importLayeredFile', 'importAssetIntoLibrary']) {
    assert.strictEqual(typeof I[fn], 'function', fn);
  }
});

test('PSD header parser validates signature/dimensions', () => {
  const psdBuf = new Uint8Array(26);
  psdBuf.set([56, 66, 80, 83, 0, 1, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 100, 0, 0, 0, 200, 0, 8, 0, 3]);
  const header = I.parsePSDHeader(psdBuf);
  assert.strictEqual(header.width, 200);
  assert.strictEqual(header.height, 100);
  assert.strictEqual(header.channels, 3);
  assert.strictEqual(header.colorMode, 3);
  assert.throws(() => I.parsePSDHeader(new Uint8Array(10)), /too small/i);
  assert.throws(() => I.parsePSDHeader(new Uint8Array(26)), /8BPS/);
});

test('PackBits decoder handles runs and literals', () => {
  // 0xFD 0x07 = run of 4 x 7; 0x02 1 2 3 = literal 1,2,3
  const src = new Uint8Array([0xFD, 7, 0x02, 1, 2, 3]);
  const out = I.decodePackBits(src, 0, src.length, 7);
  assert.deepStrictEqual(Array.from(out), [7, 7, 7, 7, 1, 2, 3]);
});

test('PSD parser reads layer records, names, opacity, blend, raw/RLE channels', () => {
  const psd = buildPSD();
  const p = I.parsePSD(psd);
  assert.strictEqual(p.width, 6);
  assert.strictEqual(p.height, 4);
  assert.strictEqual(p.colorMode, 3);
  assert.strictEqual(p.depth, 8);
  assert.strictEqual(p.layerCount, 3);
  assert.strictEqual(p.layers.length, 3);
  const a = p.layers[0], b = p.layers[1], h = p.layers[2];
  assert.strictEqual(a.name, 'Red Block');
  assert.strictEqual(a.width, 3);
  assert.strictEqual(a.height, 2);
  assert.strictEqual(a.blend, 'source-over');
  assert.strictEqual(a.opacity, 128 / 255);
  assert.strictEqual(a.visible, true);
  assert.strictEqual(a.top, 0); assert.strictEqual(a.left, 0); assert.strictEqual(a.bottom, 2); assert.strictEqual(a.right, 3);
  assert.deepStrictEqual(Array.from(a.channels.r.subarray(0, 6)), [255, 255, 255, 255, 255, 255]);
  assert.deepStrictEqual(Array.from(a.channels.g.subarray(0, 3)), [0, 0, 0]);
  assert.deepStrictEqual(Array.from(a.channels.b.subarray(0, 3)), [0, 0, 0]);
  assert.deepStrictEqual(Array.from(a.channels.a.subarray(0, 3)), [128, 128, 128]);
  assert.strictEqual(b.name, 'Blue \u00c9', 'luni unicode name');
  assert.strictEqual(b.width, 4); assert.strictEqual(b.height, 3);
  assert.strictEqual(b.blend, 'multiply');
  assert.strictEqual(b.opacity, 1);
  assert.strictEqual(b.visible, true);
  assert.deepStrictEqual(Array.from(b.channels.r.subarray(0, 12)), new Array(12).fill(10));
  assert.deepStrictEqual(Array.from(b.channels.g.subarray(0, 12)), new Array(12).fill(20));
  assert.deepStrictEqual(Array.from(b.channels.b.subarray(0, 12)), new Array(12).fill(240));
  assert.deepStrictEqual(Array.from(b.channels.a.subarray(0, 12)), new Array(12).fill(200));
  assert.strictEqual(h.name, 'Hidden Guide');
  assert.strictEqual(h.visible, false);
  assert.strictEqual(p.hasComposite, true);
  assert.strictEqual(p.composite.width, 6);
  assert.strictEqual(p.composite.height, 4);
  assert.strictEqual(p.composite.channels.r[0], 10);
  assert.strictEqual(p.composite.channels.g[0], 200);
  assert.strictEqual(p.composite.channels.b[0], 30);
});

test('PSD parser handles RLE composite and reports unsupported/truncated gracefully', () => {
  const psd = buildPSD();
  const arr = Array.from(psd);
  // Replace composite raw section with RLE for 3 channels 6x4.
  const W = 6, H = 4;
  // find composite start = end of layer/mask section: parse offsets
  const lmLen = (arr[34] << 24) | (arr[35] << 16) | (arr[36] << 8) | arr[37];
  const compStart = 38 + lmLen;
  const rle = [0, 1];
  // For each channel: row-count table (H*2) then rows (run of W)
  for (let c = 0; c < 3; c++) {
    const rows = [];
    for (let y = 0; y < H; y++) rows.push([257 - W, c === 0 ? 11 : (c === 1 ? 222 : 33)]);
    rows.forEach(r => rle.push(...be16(r.length)));
    rows.forEach(r => rle.push(...r));
  }
  const newArr = arr.slice(0, compStart).concat(rle);
  const p = I.parsePSD(new Uint8Array(newArr));
  assert.strictEqual(p.hasComposite, true);
  assert.strictEqual(p.composite.channels.r[0], 11);
  assert.strictEqual(p.composite.channels.g[0], 222);
  assert.strictEqual(p.composite.channels.b[0], 33);
  // Truncated header-only buffer yields warnings but no throw.
  const tiny = new Uint8Array(32);
  tiny.set([56, 66, 80, 83, 0, 1, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 100, 0, 0, 0, 200, 0, 8, 0, 3]);
  const tp = I.parsePSD(tiny);
  assert.strictEqual(tp.width, 200);
  assert.ok(tp.warnings.length > 0);
});

test('AI/EPS/PDF parser reads Tj/TJ, hex/escaped strings, fonts, paths, positions', () => {
  const aiStream = '%%Title: Test Graphic\n(Hello Studio) Tj\n(Layer Two Text) Tj\n0 0 100 100 re\nS\n';
  const aiParsed = I.parseAIOrPDFText(aiStream);
  assert.strictEqual(aiParsed.textItems.length, 2);
  assert.strictEqual(aiParsed.textItems[0], 'Hello Studio');
  assert.strictEqual(aiParsed.textItems[1], 'Layer Two Text');
  assert(aiParsed.pathCount > 0);
  assert.strictEqual(aiParsed.paintOps, 1);

  const rich = [
    '%!PS-Adobe-3.0',
    '/F1 24 Tf',
    '1 0 0 1 120 300 Tm',
    '(Escaped \\(paren\\) and \\\\ slash) Tj',
    '<48656C6C6F> Tj',
    '[(Com) -20 (bined) 10 ( Text)] TJ',
    'BT /F2 14 Tf 40 60 Td (Moved) Tj ET',
    '10 10 m 20 20 l 30 30 40 40 50 50 c S',
    '/Im1 Do'
  ].join('\n');
  const r = I.parseAIOrPDFText(rich);
  assert.deepStrictEqual(r.textItems, ['Escaped (paren) and \\ slash', 'Hello', 'Combined Text', 'Moved']);
  assert.ok(r.fonts.includes('F1'));
  assert.ok(r.fonts.includes('F2'));
  assert.strictEqual(r.textRuns[0].font, 'F1');
  assert.strictEqual(r.textRuns[0].size, 24);
  assert.strictEqual(r.textRuns[0].x, 120);
  assert.strictEqual(r.textRuns[0].y, 300);
  assert.strictEqual(r.textRuns[3].x, 40);
  assert.strictEqual(r.textRuns[3].y, 60);
  assert.strictEqual(r.pathCount, 3);
  assert.strictEqual(r.paintOps, 1);
  assert.strictEqual(r.imageCount, 1);

  const pdf = '/Title (Demo Doc) /MediaBox [0 0 612 792]\n/F1 12 Tf (Hi) Tj';
  const pr = I.parseAIOrPDFText(pdf);
  assert.strictEqual(pr.title, 'Demo Doc');
  assert.strictEqual(pr.mediaBox.width, 612);
  assert.strictEqual(pr.mediaBox.height, 792);
});

function be64(v) { return [...be32(Math.floor(v / 4294967296)), ...be32(v >>> 0)]; }

function buildGenericPSD(o) {
  const version = o.version || 1;
  const large = version === 2;
  const width = o.width, height = o.height, depth = o.depth || 8, colorMode = o.colorMode || 3;
  const channels = o.channels != null ? o.channels : 3;
  const layers = o.layers || [];
  const bps = depth === 8 ? 1 : depth === 16 ? 2 : 4;
  function encSamples(arr) {
    if (depth === 8) return arr.map(v => v & 255);
    if (depth === 16) { const out = []; arr.forEach(v => out.push(...be16(Math.round(v * 257)))); return out; }
    const buf = Buffer.alloc(arr.length * 4);
    arr.forEach((v, i) => buf.writeFloatBE(v / 255, i * 4));
    return [...buf];
  }
  const body = [];
  body.push(...be16(layers.length));
  const recData = layers.map(function (L) {
    const chIds = Object.keys(L.channels || {}).map(Number).sort((a, b) => a - b);
    const chDatas = chIds.map(id => [0, 0, ...encSamples(L.channels[id])]);
    body.push(...be32(L.top || 0), ...be32(L.left || 0), ...be32((L.top || 0) + L.h), ...be32((L.left || 0) + L.w));
    body.push(...be16(chIds.length));
    chIds.forEach(function (id, ci) {
      body.push(...be16(id & 0xffff));
      if (large) body.push(...be64(chDatas[ci].length)); else body.push(...be32(chDatas[ci].length));
    });
    body.push(...str('8BIM'), ...str(L.blend || 'norm'));
    body.push((L.opacity == null ? 255 : L.opacity) & 255, L.clipping || 0, L.flags || 0, 0);
    let maskPart;
    if (L.maskInfo) maskPart = [...be32(18), ...be32(L.maskInfo.top), ...be32(L.maskInfo.left), ...be32(L.maskInfo.bottom), ...be32(L.maskInfo.right), L.maskInfo.defaultColor || 0, L.maskInfo.flags || 0];
    else maskPart = [...be32(0)];
    const nb = str(L.name || 'Layer');
    const namePart = [nb.length, ...nb];
    while (namePart.length % 4) namePart.push(0);
    const extra = [...maskPart, ...be32(0), ...namePart];
    body.push(...be32(extra.length), ...extra);
    return chDatas;
  });
  recData.forEach(function (datas) { datas.forEach(function (d) { body.push(...d); }); });
  const lmSection = large ? [...be64(body.length), ...body, ...be32(0)] : [...be32(body.length), ...body, ...be32(0)];
  const out = [];
  out.push(...str('8BPS'), ...be16(version), 0, 0, 0, 0, 0, 0);
  out.push(...be16(channels), ...be32(height), ...be32(width), ...be16(depth), ...be16(colorMode));
  out.push(...be32(0), ...be32(0));
  if (large) out.push(...be64(lmSection.length), ...lmSection); else out.push(...be32(lmSection.length), ...lmSection);
  if (o.composite) {
    out.push(...be16(0));
    o.composite.forEach(function (arr) { out.push(...encSamples(arr)); });
  }
  return new Uint8Array(out);
}

test('PSB v2 + 16-bit layer records and composite decode', () => {
  const buf = buildGenericPSD({
    version: 2, width: 2, height: 2, depth: 16, colorMode: 3, channels: 4,
    layers: [{ name: 'PSB 16-bit', top: 0, left: 0, w: 2, h: 2, channels: { '-1': [255, 255, 255, 255], 0: [255, 128, 0, 64], 1: [0, 128, 255, 64], 2: [10, 20, 30, 40] } }],
    composite: [[255, 255, 255, 255], [255, 255, 255, 255], [0, 0, 0, 0], [255, 255, 255, 255]]
  });
  const p = I.parsePSD(buf);
  assert.strictEqual(p.version, 2);
  assert.strictEqual(p.psb, true);
  assert.strictEqual(p.depth, 16);
  assert.strictEqual(p.layers.length, 1);
  const L = p.layers[0];
  assert.strictEqual(L.name, 'PSB 16-bit');
  assert.deepStrictEqual(Array.from(L.channels.r), [255, 128, 0, 64]);
  assert.deepStrictEqual(Array.from(L.channels.g), [0, 128, 255, 64]);
  assert.deepStrictEqual(Array.from(L.channels.b), [10, 20, 30, 40]);
  assert.deepStrictEqual(Array.from(L.channels.a), [255, 255, 255, 255]);
  assert.strictEqual(p.hasComposite, true);
  assert.strictEqual(p.composite.channels.r[1], 255);
  assert.strictEqual(p.warnings.some(w => /not supported/i.test(w) && /depth|version/i.test(w)), false);
});

test('32-bit float PSD samples downsample to 8-bit', () => {
  const buf = buildGenericPSD({
    width: 1, height: 1, depth: 32, colorMode: 3, channels: 3,
    layers: [{ name: 'Float Layer', top: 0, left: 0, w: 1, h: 1, channels: { 0: [255], 1: [128], 2: [0] } }]
  });
  const p = I.parsePSD(buf);
  assert.strictEqual(p.layers.length, 1);
  const L = p.layers[0];
  assert.strictEqual(L.channels.r[0], 255);
  assert.strictEqual(L.channels.g[0], 128);
  assert.strictEqual(L.channels.b[0], 0);
});

test('CMYK and Lab PSD modes convert to RGBA correctly', () => {
  const cmyk = buildGenericPSD({
    width: 2, height: 1, depth: 8, colorMode: 4, channels: 4,
    layers: [{ name: 'CMYK', top: 0, left: 0, w: 2, h: 1, channels: { 0: [0, 255], 1: [255, 0], 2: [255, 255], 3: [0, 0] } }]
  });
  const cp = I.parsePSD(cmyk);
  const rgba = I.rgbaFromChannels(2, 1, cp.layers[0].channels, 4, false);
  assert.deepStrictEqual(Array.from(rgba.slice(0, 4)), [255, 0, 0, 255]);
  assert.deepStrictEqual(Array.from(rgba.slice(4, 8)), [0, 255, 0, 255]);

  const lab = buildGenericPSD({
    width: 3, height: 1, depth: 8, colorMode: 9, channels: 3,
    layers: [{ name: 'Lab', top: 0, left: 0, w: 3, h: 1, channels: { 0: [255, 128, 0], 1: [128, 128, 128], 2: [128, 128, 128] } }]
  });
  const lp = I.parsePSD(lab);
  const lr = I.rgbaFromChannels(3, 1, lp.layers[0].channels, 9, false);
  assert.ok(lr[0] >= 250 && lr[1] >= 250 && lr[2] >= 250, 'Lab white');
  assert.ok(lr[8] <= 5 && lr[9] <= 5 && lr[10] <= 5, 'Lab black');
  assert.ok(Math.abs(lr[4] - 119) <= 4, 'Lab mid gray ' + lr[4]);
});

test('PSD masks multiply alpha and clipping groups clip to base layer', () => {
  const buf = buildGenericPSD({
    width: 4, height: 2, depth: 8, colorMode: 3, channels: 4,
    layers: [
      { name: 'Base', top: 0, left: 0, w: 2, h: 2, channels: { 0: [10, 10, 10, 10], 1: [20, 20, 20, 20], 2: [30, 30, 30, 30], '-1': [128, 128, 128, 128] } },
      { name: 'Clipped', top: 0, left: 0, w: 4, h: 1, clipping: 1, channels: { 0: [255, 255, 255, 255], 1: [0, 0, 0, 0], 2: [0, 0, 0, 0], '-1': [255, 255, 255, 255] } },
      { name: 'Masked', top: 0, left: 0, w: 2, h: 1, maskInfo: { top: 0, left: 0, bottom: 1, right: 2, defaultColor: 0, flags: 0 }, channels: { 0: [200, 200], 1: [100, 100], 2: [50, 50], '-1': [255, 255], '-2': [255, 0] } }
    ]
  });
  const p = I.parsePSD(buf);
  assert.strictEqual(p.layers.length, 3);
  const clipped = p.layers[1];
  assert.deepStrictEqual(Array.from(clipped.channels.a), [128, 128, 0, 0]);
  const masked = p.layers[2];
  assert.deepStrictEqual(Array.from(masked.channels.a), [255, 0]);
});

test('ToUnicode CMap parser maps codes and PDF text uses it', () => {
  const cmapText = 'begincmap 2 beginbfchar <01> <0048> <02> <0069> endbfchar 1 beginbfrange <30> <32> <0061> endbfrange endcmap';
  const cm = I.parseToUnicodeCMap(cmapText);
  assert.strictEqual(cm.map['01'], 'H');
  assert.strictEqual(cm.map['02'], 'i');
  assert.strictEqual(cm.map['30'], 'a');
  assert.strictEqual(cm.map['32'], 'c');
  assert.strictEqual(cm.keyLen, 1);
  const parsed = I.parseAIOrPDFText('BT <0102> Tj <303132> Tj ET', { charMap: cm });
  assert.deepStrictEqual(parsed.textItems, ['Hi', 'abc']);
  const twoByte = I.parseToUnicodeCMap('beginbfchar <0001> <4F60> <0002> <597D> endbfchar');
  assert.strictEqual(twoByte.keyLen, 2);
  const p2 = I.parseAIOrPDFText('BT <00010002> Tj ET', { charMap: twoByte });
  assert.deepStrictEqual(p2.textItems, ['你好']);
});

test('AI/EPS/PDF vector path extraction returns fills, strokes, colors, widths, points', () => {
  const r = I.parseAIOrPDFText('1 0 0 rg 10 20 100 50 re f 0 0 1 RG 2 w 0 0 m 50 50 l 100 100 l S');
  assert.strictEqual(r.vectorPaths.length, 2);
  const rect = r.vectorPaths[0];
  assert.strictEqual(rect.closed, true);
  assert.strictEqual(rect.fill, true);
  assert.strictEqual(rect.stroke, false);
  assert.strictEqual(rect.fillColor, '#ff0000');
  assert.deepStrictEqual(rect.points, [[10, 20], [110, 20], [110, 70], [10, 70]]);
  const line = r.vectorPaths[1];
  assert.strictEqual(line.closed, false);
  assert.strictEqual(line.stroke, true);
  assert.strictEqual(line.fill, false);
  assert.strictEqual(line.strokeColor, '#0000ff');
  assert.strictEqual(line.lineWidth, 2);
  assert.deepStrictEqual(line.points, [[0, 0], [50, 50], [100, 100]]);

  const curve = I.parseAIOrPDFText('0 0 m 10 20 20 20 30 0 c S');
  assert.strictEqual(curve.vectorPaths.length, 1);
  assert.ok(curve.vectorPaths[0].points.length >= 11, 'cubic flattened points');
  assert.deepStrictEqual(curve.vectorPaths[0].points[curve.vectorPaths[0].points.length - 1], [30, 0]);
});

(async function () {
  const content = 'BT /F1 18 Tf 72 700 Td (Compressed PDF Headline) Tj [(Part A) ( Part B)] TJ ET';
  const compressed = zlib.deflateSync(Buffer.from(content, 'latin1'));
  const head = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Length ' + compressed.length + ' /Filter /FlateDecode >>\nstream\n', 'latin1');
  const tail = Buffer.from('\nendstream\nendobj\n%%EOF\n', 'latin1');
  const pdfBytes = new Uint8Array(Buffer.concat([head, compressed, tail]));
  const ex = await I.extractPDFText(pdfBytes);
  assert.strictEqual(ex.inflatedStreams, 1);
  assert.ok(ex.text.includes('Compressed PDF Headline'), 'inflated content present');
  const parsed = I.parseAIOrPDFText(ex.text);
  assert.ok(parsed.textItems.includes('Compressed PDF Headline'));
  assert.ok(parsed.textItems.includes('Part A Part B'));
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' PDF FlateDecode streams are inflated for text extraction');

  // Compressed ToUnicode CMap + compressed content stream using custom glyph codes.
  const cmapContent = 'begincmap 2 beginbfchar <01> <0048> <02> <0069> endbfchar endcmap';
  const cmapComp = zlib.deflateSync(Buffer.from(cmapContent, 'latin1'));
  const textContent = 'BT /F1 12 Tf <0102> Tj ET';
  const textComp = zlib.deflateSync(Buffer.from(textContent, 'latin1'));
  const pdf2 = new Uint8Array(Buffer.concat([
    Buffer.from('%PDF-1.5\n1 0 obj\n<< /Length ' + cmapComp.length + ' /Filter /FlateDecode >>\nstream\n', 'latin1'), cmapComp,
    Buffer.from('\nendstream\nendobj\n2 0 obj\n<< /Length ' + textComp.length + ' /Filter /FlateDecode >>\nstream\n', 'latin1'), textComp,
    Buffer.from('\nendstream\nendobj\n%%EOF\n', 'latin1')
  ]));
  const ex2 = await I.extractPDFText(pdf2);
  assert.strictEqual(ex2.inflatedStreams, 2);
  assert.strictEqual(ex2.cmapCount, 1);
  assert.strictEqual(ex2.toUnicode.map['01'], 'H');
  const parsed2 = I.parseAIOrPDFText(ex2.text, { charMap: ex2.toUnicode });
  assert.ok(parsed2.textItems.includes('Hi'), 'ToUnicode mapped text: ' + JSON.stringify(parsed2.textItems));
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' Compressed PDF ToUnicode CMap maps custom font codes to text');
  console.log('\nALL IMPORT EXTRAS TESTS PASSED (' + passed + '/' + passed + ')');
})().catch(function (e) { console.error(e); process.exit(1); });
