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

console.log('All Export Extras unit tests passed successfully!');
