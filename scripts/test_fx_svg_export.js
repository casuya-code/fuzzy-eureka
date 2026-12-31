const assert = require('assert');
const F = require('../js/app/55-fx-stack-parity.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}

test('parseColor handles hex/rgb forms and lerpColor interpolates channels', () => {
  assert.deepStrictEqual(F.parseColor('#ff0000'), [255, 0, 0, 1]);
  assert.deepStrictEqual(F.parseColor('#0f0'), [0, 255, 0, 1]);
  assert.deepStrictEqual(F.parseColor('#ff000080')[3] > 0.49 && F.parseColor('#ff000080')[3] < 0.51, true);
  assert.deepStrictEqual(F.parseColor('rgba(255,0,0,0.5)'), [255, 0, 0, 0.5]);
  assert.strictEqual(F.parseColor('not-a-color'), null);
  assert.strictEqual(F.lerpColor('#000000', '#ffffff', 0.5), '#808080');
  assert.strictEqual(F.lerpColor('#ff0000', '#0000ff', 0.5), '#800080');
  assert.strictEqual(F.normalizeColor('#ABC', '#000000'), '#aabbcc');
  assert.strictEqual(F.normalizeColor('bogus', '#123456'), '#123456');
  assert.strictEqual(F.isColorValue('rgba(1,2,3,0.5)'), true);
  assert.strictEqual(F.isColorValue(12), false);
});

test('color param metadata identifies color-valued stack params only', () => {
  assert.strictEqual(F.isColorParam('tint', 'color'), true);
  assert.strictEqual(F.isColorParam('glow', 'color'), true);
  assert.strictEqual(F.isColorParam('shadow', 'color'), true);
  assert.strictEqual(F.isColorParam('bevel', 'hi'), true);
  assert.strictEqual(F.isColorParam('gglow', 'c2'), true);
  assert.strictEqual(F.isColorParam('adjust', 'hue'), false);
  assert.strictEqual(F.isColorFxParamKey('fx.fx_tint_0.color'), true);
  assert.strictEqual(F.isColorFxParamKey('fx.t1.color'), true);
  assert.strictEqual(F.isColorFxParamKey('fx.t1.amt'), false);
  assert.strictEqual(F.isColorFxParamKey('fx.t1.color', [{ id: 't1', type: 'tint' }]), true);
  assert.strictEqual(F.isColorFxParamKey('fx.t1.color', [{ id: 't1', type: 'blur' }]), false);
});

test('normalizeItem handles motion blur and rejects unknown types', () => {
  const mb = F.normalizeItem({ type: 'mblur', amt: 999, angle: -720 }, 0);
  assert.strictEqual(mb.type, 'mblur');
  assert.strictEqual(mb.amt, 50);
  assert.strictEqual(mb.angle, -360);
  assert.deepStrictEqual(F.normalizeItem({ type: 'mblur' }, 2), { id: 'fx_mblur_2', type: 'mblur', on: true, amt: 8, angle: 0 });
  assert.strictEqual(F.normalizeItem({ type: 'nope' }, 0), null);
  assert.strictEqual(F.normalizeStack([{ type: 'tint', color: 'rgb(255,0,0)' }, null, { type: 'bogus' }]).length, 1);
  assert.strictEqual(F.normalizeStack([{ type: 'tint', color: 'rgb(255,0,0)' }])[0].color, '#ff0000');
});

test('buildLayerFilter emits SVG filter primitives for supported stack', () => {
  const stack = [
    { id: 'a', type: 'blur', r: 4 },
    { id: 'b', type: 'mblur', amt: 6, angle: 0 },
    { id: 'c', type: 'adjust', sat: 120, hue: 15, bri: 110, con: 90, inv: true },
    { id: 'd', type: 'tint', color: '#ff6600', amt: 25 },
    { id: 'e', type: 'advcolor', rm: 1.1, gm: 1, bm: 0.9, am: 1, ro: 4, go: 0, bo: 0, ao: 0 },
    { id: 'f', type: 'shadow', dx: 4, dy: 5, blur: 3, color: '#000000', alpha: 0.6 },
    { id: 'g', type: 'glow', r: 10, color: '#7df9ff', passes: 2 }
  ];
  const out = F.buildLayerFilter(stack, 'testf');
  assert.strictEqual(out.rasterFallback, false);
  assert.strictEqual(out.hasFilter, true);
  assert.deepStrictEqual(out.unsupported, []);
  assert.strictEqual(out.supported.join(','), 'blur,mblur,adjust,tint,advcolor,shadow,glow');
  assert.ok(out.xml.indexOf('<filter id="testf"') >= 0);
  assert.ok(out.xml.indexOf('feGaussianBlur') >= 0);
  assert.ok(out.xml.indexOf('feColorMatrix') >= 0);
  assert.ok(out.xml.indexOf('feComponentTransfer') >= 0);
  assert.ok(out.xml.indexOf('feFlood') >= 0);
  assert.ok(out.xml.indexOf('feMerge') >= 0);
  assert.ok(out.xml.indexOf('stdDeviation="4"') >= 0);
});

test('buildLayerFilter flags chroma/bevel/gglow as unsupported raster fallback', () => {
  const out = F.buildLayerFilter([
    { type: 'chroma', shift: 4 }, { type: 'bevel', size: 2 }, { type: 'gglow', r: 12 }, { type: 'blur', r: 2 }
  ], 'fall');
  assert.strictEqual(out.rasterFallback, true);
  assert.deepStrictEqual(out.unsupported, ['chroma', 'bevel', 'gglow']);
  assert.deepStrictEqual(out.supported, ['blur']);
  assert.ok(out.xml.indexOf('feGaussianBlur') >= 0);
  const onlyBad = F.buildLayerFilter([{ type: 'bevel', size: 1 }], 'fall2');
  assert.strictEqual(onlyBad.hasFilter, false);
  assert.strictEqual(onlyBad.xml, '');
  assert.strictEqual(onlyBad.rasterFallback, true);
  const off = F.buildLayerFilter([{ type: 'blur', r: 10, on: false }], 'x');
  assert.strictEqual(off.hasFilter, false);
  assert.strictEqual(off.rasterFallback, false);
});

test('built-in named presets sanitize, export/import and apply to stacks', () => {
  const builtins = F.builtinPresets();
  assert.ok(builtins.length >= 8);
  for (const b of builtins) {
    assert.ok(b.name.length > 0);
    assert.ok(Array.isArray(b.stack) && b.stack.length > 0);
    assert.strictEqual(b.stack.every(x => x.type && x.id), true);
  }
  assert.ok(builtins.some(p => p.name === 'Noir' && p.stack[0].sat === 0));
  assert.ok(builtins.some(p => p.category === 'animation' && p.stack.some(x => x.type === 'mblur')));
  const exp = F.exportLibrary([{ name: 'My Look', category: 'color', stack: [{ type: 'tint', color: '#00ff00', amt: 30 }] }]);
  assert.strictEqual(exp.type, 'flipbook-color-presets');
  assert.ok(exp.presets.some(p => p.name === 'My Look'));
  const merged = F.importLibrary({ presets: [{ name: 'My Look', stack: [{ type: 'glow', color: '#ffffff', r: 9 }] }, { name: 'Second', category: 'animation', stack: [{ type: 'mblur', amt: 12, angle: 45 }] }] }, [{ name: 'My Look', stack: [{ type: 'tint', color: '#000000' }] }]);
  assert.strictEqual(merged.count, 2);
  assert.strictEqual(merged.library.length, 2);
  assert.strictEqual(merged.library[0].stack[0].type, 'glow');
  const applied = F.applyPresetToStack([{ id: 'keepme', type: 'glow', r: 5 }], { stack: [{ type: 'glow', r: 20 }, { type: 'tint', color: '#ff0000', amt: 10 }] }, 'merge');
  assert.strictEqual(applied.length, 2);
  assert.strictEqual(applied[0].id, 'keepme');
  assert.strictEqual(applied[0].r, 20);
  const replaced = F.applyPresetToStack([{ id: 'old', type: 'blur', r: 8 }], { stack: [{ type: 'tint', color: '#0000ff', amt: 10 }] }, 'replace');
  assert.strictEqual(replaced.length, 1);
  assert.strictEqual(replaced[0].type, 'tint');
  assert.ok(replaced[0].id !== 'old');
  assert.strictEqual(F.findPreset('Noir', []).name, 'Noir');
  assert.strictEqual(F.findPreset('DoesNotExist', []), null);
  assert.deepStrictEqual(F.importLibrary({ presets: [{ name: '', stack: [] }] }, []), { library: [], count: 0 });
});

console.log('\nAll ' + passed + ' fx parity node tests passed.');


