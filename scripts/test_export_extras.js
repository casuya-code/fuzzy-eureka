/* Node unit tests for Export extras (Queue 50) */
const assert = require('assert');
const X = require('../js/app/24-export-extras.js');

console.log('Testing Export Extras (Queue 50)...');

// 1. Color parsing
const col = X.parseColor('#ff5733');
assert.strictEqual(col.r, 255 / 255);
assert.strictEqual(col.a, 1);

// 2. GIF quantization & encoder
const w = 16, h = 16;
const frames = [];
for (let f = 0; f < 2; f++) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = (x * 10) % 256;
      data[idx + 1] = (y * 10) % 256;
      data[idx + 2] = f * 100;
      data[idx + 3] = 255;
    }
  }
  frames.push({ data, hold: f + 1 });
}
const gifBytes = X.encodeGIF(frames, { width: w, height: h, fps: 12, transparent: true, loop: 0 });
assert(gifBytes instanceof Uint8Array);
assert(gifBytes.length > 100);
assert.strictEqual(String.fromCharCode(gifBytes[0], gifBytes[1], gifBytes[2], gifBytes[3], gifBytes[4], gifBytes[5]), 'GIF89a');
console.log('GIF encoder OK (bytes:', gifBytes.length, ')');

// 3. Companion metadata builders
const sheetMeta = X.buildSpritesheetMeta({
  sceneName: 'Scene 1', imageName: 'sheet.png', width: 32, height: 32, cols: 2, rows: 2,
  frameStart: 0, fps: 12, alpha: true, frames: [{ hold: 1 }, { hold: 2 }]
});
assert.strictEqual(sheetMeta.kind, 'spritesheet');
assert.strictEqual(sheetMeta.frames.length, 2);
assert.strictEqual(sheetMeta.frames[0].w, 32);
assert.strictEqual(sheetMeta.frames[0].x, 0);
assert.strictEqual(sheetMeta.frames[1].x, 32);

const seqMeta = X.buildSequenceMeta({
  sceneName: 'Scene 1', width: 32, height: 32, fps: 12, alpha: true, frameStart: 1,
  frames: [{ hold: 1, label: 'Start' }, { hold: 1 }], files: ['frame_001.png', 'frame_002.png']
});
assert.strictEqual(seqMeta.kind, 'png-sequence');
assert.strictEqual(seqMeta.frames.length, 2);
assert.strictEqual(seqMeta.frames[0].label, 'Start');
assert(seqMeta.videoHints && seqMeta.videoHints.ffmpegWebmAlpha.includes('yuva420p'));
console.log('Companion metadata builders OK');

// 4. Lottie exporter
const lottieDoc = X.buildLottie({
  name: 'Test Scene', width: 100, height: 80, fps: 12, duration: 12,
  assets: [],
  layers: [
    {
      name: 'Vector Layer', opacity: 1,
      slices: [
        {
          ip: 0, op: 12,
          shapes: [
            { p: [[10, 10], [50, 10], [50, 50], [10, 50]], closed: true, fill: '#ffcc00', c: '#16202b', w: 2 }
          ]
        }
      ]
    }
  ]
});
assert.strictEqual(lottieDoc.nm, 'Test Scene');
assert.strictEqual(lottieDoc.layers.length, 1);
assert.strictEqual(lottieDoc.layers[0].ty, 4); // shape layer
assert(lottieDoc.layers[0].shapes.length > 0);
console.log('Lottie exporter OK');

// 5. Post-57 C22: GIF global palette / fixed palette / color cap / dither options
const gp = X.buildGlobalPalette(frames, { maxColors: 4, transparent: false });
assert(gp.length >= 1 && gp.length <= 4);
assert(gp.every(c => Array.isArray(c) && c.length === 3));
const fixed = X.quantizeFrame(frames[0].data, { width: w, height: h, maxColors: 4, palette: [[255, 0, 0], [0, 255, 0]] });
assert.strictEqual(fixed.palette.length, 2);
assert(Array.from(fixed.indices).every(i => i < 2));
const gifGlobal = X.encodeGIF(frames, { width: w, height: h, fps: 12, maxColors: 4, paletteMode: 'global', dither: false });
const gifPerFrame = X.encodeGIF(frames, { width: w, height: h, fps: 12, maxColors: 4, paletteMode: 'per-frame', dither: false });
const gifGlobal2 = X.encodeGIF(frames, { width: w, height: h, fps: 12, maxColors: 4, paletteMode: 'global', dither: false });
assert(gifGlobal instanceof Uint8Array && gifGlobal.length > 100);
assert.deepStrictEqual(Array.from(gifGlobal), Array.from(gifGlobal2));
assert.notDeepStrictEqual(Array.from(gifGlobal), Array.from(gifPerFrame));
console.log('GIF global/fixed palette options OK');

// 6. Post-57 C22: Lottie native easing tangents / hold / per-property ease
const easeLin = X.lottieEaseSpec('linear');
assert.strictEqual(easeLin.x1, 0); assert.strictEqual(easeLin.x2, 1);
const easeSmooth = X.lottieEaseSpec(1);
assert(easeSmooth.x1 > 0 && easeSmooth.x2 < 1 && easeSmooth.y2 > 0);
const easeBez = X.lottieEaseSpec({ points: [0.2, 0.1, 0.8, 0.9] });
assert.deepStrictEqual(easeBez, { x1: 0.2, y1: 0.1, x2: 0.8, y2: 0.9 });
assert.strictEqual(X.lottieEaseSpec(3).hold, true);
assert.strictEqual(X.lottieEaseSpec('hold').hold, true);
const kfA = { f: 0, ease: 2, props: { x: 0, rot: 0, scaleX: 1, scaleY: 1, opacity: 1 } };
const kfB = { f: 12, ease: 1, props: { x: 100, rot: 90, scaleX: 2, scaleY: 2, opacity: 0.5 }, propEase: { x: { points: [0.1, 0.2, 0.3, 0.4] } } };
assert.deepStrictEqual(X.lottieKeyEaseFor(kfA, 'x'), X.lottieEaseSpec(2));
assert.deepStrictEqual(X.lottieKeyEaseFor(kfB, 'x'), { x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.4 });
const track = X.buildLottiePropTrack([
  { t: 0, s: [0, 0, 0], ease: { x1: 0.25, y1: 0.1, x2: 0.75, y2: 0.9 } },
  { t: 12, s: [100, 50, 0], ease: { hold: true } },
  { t: 24, s: [100, 50, 0] }
]);
assert.strictEqual(track.a, 1); assert.strictEqual(track.k.length, 3);
assert.deepStrictEqual(track.k[0].o, { x: [0.25, 0.25, 0.25], y: [0.1, 0.1, 0.1] });
assert.deepStrictEqual(track.k[0].i, { x: [0.75, 0.75, 0.75], y: [0.9, 0.9, 0.9] });
assert.strictEqual(track.k[1].h, 1);
assert.strictEqual(X.buildLottiePropTrack([{ t: 0, s: 42 }]).a, 0);
assert.strictEqual(X.buildLottiePropTrack([{ t: 0, s: 42 }]).k, 42);
console.log('Lottie easing helpers OK');

// 7. Post-57 C22: native Lottie effect-stack mapping (blur/shadow/tint) + unmapped detection
const fxOk = X.lottieEffectStack({ fxStack: [
  { type: 'blur', r: 6, on: true },
  { type: 'shadow', dx: 4, dy: 8, blur: 5, color: '#112233', alpha: 0.5, on: true },
  { type: 'tint', color: '#ff0000', amt: 40, on: true }
] });
assert.strictEqual(fxOk.ef.length, 3);
assert.strictEqual(fxOk.unmapped.length, 0);
assert.strictEqual(fxOk.ef[0].ty, 29);
assert.strictEqual(fxOk.ef[1].ty, 25);
assert.strictEqual(fxOk.ef[2].ty, 20);
assert(fxOk.ef[0].ef[0].v.k === 6);
const fxBad = X.lottieEffectStack({ fxStack: [{ type: 'blur', r: 3, on: true }, { type: 'chroma', shift: 4, on: true }, { type: 'glow', r: 10, on: true }] });
assert.strictEqual(fxBad.ef.length, 1);
assert.deepStrictEqual(fxBad.unmapped, ['chroma', 'glow']);
const fxLegacy = X.lottieEffectStack({ blur: 2, tintAmt: 50, tintC: '#00ff00' });
assert.strictEqual(fxLegacy.ef.length, 2);
assert.strictEqual(fxLegacy.unmapped.length, 0);
const lottieFxDoc = X.buildLottie({
  name: 'FX', width: 100, height: 80, fps: 12, duration: 12, assets: [],
  layers: [{ name: 'V', ef: fxOk.ef, slices: [{ ip: 0, op: 12, shapes: [{ p: [[0, 0], [10, 0], [10, 10]], closed: true, fill: '#fff' }] }] }]
});
assert.strictEqual(lottieFxDoc.layers[0].ef.length, 3);
console.log('Lottie effect-stack mapping OK');

// 8. Post-57 C22: WebM muxer (EBML, BlockGroup, BlockAdditional alpha)
function ascii(buf) { return Buffer.from(buf).toString('latin1'); }
const webmNoAlpha = X.buildWebM({ width: 64, height: 32, codec: 'vp09.00.10.08', frames: [
  { data: new Uint8Array([1, 2, 3, 4]), timestamp: 0, duration: 83, key: true },
  { data: new Uint8Array([5, 6, 7, 8]), timestamp: 83, duration: 83, key: false }
] });
assert(webmNoAlpha instanceof Uint8Array && webmNoAlpha.length > 40);
assert.deepStrictEqual(Array.from(webmNoAlpha.slice(0, 4)), [0x1A, 0x45, 0xDF, 0xA3]);
const webmStr = ascii(webmNoAlpha);
assert(webmStr.includes('webm'));
assert(webmStr.includes('V_VP9'));
assert(!webmStr.includes('V_VP8'));
const webmOne = X.buildWebM({ width: 64, height: 32, codec: 'vp09.00.10.08', frames: [
  { data: new Uint8Array([1, 2, 3, 4]), timestamp: 0, duration: 83, key: true }
] });
assert(webmNoAlpha.length > webmOne.length, '2 frames should be larger than 1 frame');
const webmAlpha = X.buildWebM({ width: 64, height: 32, codec: 'vp8', frames: [
  { data: new Uint8Array([1, 2, 3, 4]), alpha: new Uint8Array([9, 8]), timestamp: 0, duration: 100, key: true }
] });
const waStr = ascii(webmAlpha);
assert(waStr.includes('V_VP8'));
assert(webmAlpha.length > webmOne.length, 'alpha payload adds bytes');
assert(waStr.includes('\x09\x08'), 'alpha payload embedded');
console.log('WebM muxer OK');

console.log('All Export Extras unit tests passed successfully!');
