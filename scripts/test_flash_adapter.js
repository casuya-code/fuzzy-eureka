/* Node unit tests for Flash adapter & guidance (Queue 52) */
const assert = require('assert');
const F = require('../js/app/26-flash-adapter.js');

console.log('Testing SWF/FLA Guidance & Adapter (Queue 52)...');

// 1. Guidance object check
assert(F.FLASH_GUIDANCE && F.FLASH_GUIDANCE.title);
assert(F.FLASH_GUIDANCE.alternatives.length >= 3);
console.log('Flash guidance structure OK');

// 2. XFL/Vector JSON Packet adapter check
const packet = {
  name: 'Adapted Flash Scene',
  fps: 24,
  width: 1280,
  height: 720,
  layers: [
    { name: 'Character Vector', type: 'raster', opacity: 1 },
    { name: 'Background Art', type: 'raster', opacity: 0.8 }
  ]
};
const adapted = F.adaptFlashVectorScenePacket(packet);
assert.strictEqual(adapted.v, 3);
assert.strictEqual(adapted.w, 1280);
assert.strictEqual(adapted.h, 720);
assert.strictEqual(adapted.fps, 24);
assert.strictEqual(adapted.scenes.length, 1);
assert.strictEqual(adapted.scenes[0].n, 'Adapted Flash Scene');
assert.strictEqual(adapted.scenes[0].LM.length, 2);
assert.strictEqual(adapted.scenes[0].LM[0].n, 'Character Vector');
console.log('XFL/Vector JSON adapter OK');

console.log('All SWF/FLA unit tests passed successfully!');
