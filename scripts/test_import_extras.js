/* Node unit tests for Import extras (Queue 51) */
const assert = require('assert');
const I = require('../js/app/25-import-extras.js');

console.log('Testing Import Extras (Queue 51)...');

// 1. PSD header parser validation
// Valid 8BPS header buffer: signature '8BPS', version 1, 6 reserved bytes, channels=3, height=100, width=200, depth=8, colorMode=3 (RGB)
const psdBuf = new Uint8Array(26);
psdBuf.set([56, 66, 80, 83, 0, 1, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 100, 0, 0, 0, 200, 0, 8, 0, 3]);
const header = I.parsePSDHeader(psdBuf);
assert.strictEqual(header.width, 200);
assert.strictEqual(header.height, 100);
assert.strictEqual(header.channels, 3);
assert.strictEqual(header.colorMode, 3);
console.log('PSD header parser OK');

// 2. AI/EPS/PDF text & path parser validation
const aiStream = '%%Title: Test Graphic\n(Hello Studio) Tj\n(Layer Two Text) Tj\n0 0 100 100 re\nS\n';
const aiParsed = I.parseAIOrPDFText(aiStream);
assert.strictEqual(aiParsed.textItems.length, 2);
assert.strictEqual(aiParsed.textItems[0], 'Hello Studio');
assert.strictEqual(aiParsed.textItems[1], 'Layer Two Text');
assert(aiParsed.pathCount > 0);
console.log('AI/EPS/PDF text/path parser OK');

console.log('All Import Extras unit tests passed successfully!');
