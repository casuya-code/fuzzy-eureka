const assert = require('assert');
const T = require('../js/app/54-text-anim.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}
function near(a, b, eps) { assert.ok(Math.abs(a - b) <= (eps == null ? 1e-6 : eps), a + ' != ' + b); }

test('animSettings normalizes mode and clamps timing fields', () => {
  assert.deepStrictEqual(T.animSettings({}), { mode: '', stagger: 2, duration: 8, amp: 12 });
  assert.deepStrictEqual(T.animSettings(null), { mode: '', stagger: 2, duration: 8, amp: 12 });
  assert.deepStrictEqual(T.animSettings({ charAnim: 'POP', charStagger: 99, charDuration: 0, charAmp: 999 }), { mode: 'pop', stagger: 30, duration: 1, amp: 80 });
  assert.strictEqual(T.animSettings({ charAnim: 'spin' }).mode, '');
  assert.strictEqual(T.animSettings({ charAnim: 'wave', charStagger: -5, charDuration: 99, charAmp: -3 }).stagger, 0);
  assert.strictEqual(T.animSettings({ charAnim: 'wave', charStagger: -5, charDuration: 99, charAmp: -3 }).duration, 60);
  assert.strictEqual(T.animSettings({ charAnim: 'wave', charStagger: -5, charDuration: 99, charAmp: -3 }).amp, 0);
});

test('charState returns identity when no mode and schedules typewriter/fade/pop/wave', () => {
  const idle = T.charState({}, 4, 2, 5);
  assert.deepStrictEqual({ alpha: idle.alpha, scale: idle.scale, dx: idle.dx, dy: idle.dy, rot: idle.rot, visible: idle.visible }, { alpha: 1, scale: 1, dx: 0, dy: 0, rot: 0, visible: true });

  const tw = { charAnim: 'typewriter', charStagger: 2, charDuration: 8, charAmp: 10 };
  assert.strictEqual(T.charState(tw, 0, 0, 4).visible, true);
  assert.strictEqual(T.charState(tw, 0, 1, 4).visible, false);
  assert.strictEqual(T.charState(tw, 2, 1, 4).visible, true);
  assert.strictEqual(T.charState(tw, 10, 4, 4).alpha, 1);

  const fade = { charAnim: 'fade', charStagger: 2, charDuration: 8, charAmp: 10 };
  assert.strictEqual(T.charState(fade, 0, 0, 4).visible, false);
  assert.strictEqual(T.charState(fade, 0, 0, 4).alpha, 0);
  near(T.charState(fade, 4, 0, 4).alpha, 0.875);
  near(T.charState(fade, 4, 1, 4).alpha, 0.578125);
  assert.strictEqual(T.charState(fade, 100, 3, 4).alpha, 1);

  const pop = { charAnim: 'pop', charStagger: 0, charDuration: 8, charAmp: 16 };
  const p = T.charState(pop, 4, 0, 2);
  near(p.alpha, 0.875);
  near(p.scale, 0.4 + 0.6 * 0.875);
  near(p.dy, (1 - 0.875) * 16);
  assert.strictEqual(p.visible, true);

  const wave = { charAnim: 'wave', charStagger: 2, charDuration: 8, charAmp: 10 };
  const w0 = T.charState(wave, 0, 0, 4);
  near(w0.dy, 0); near(w0.rot, 0.12); assert.strictEqual(w0.alpha, 1); assert.strictEqual(w0.visible, true);
  const w1 = T.charState(wave, 0, 1, 4);
  near(w1.dy, -10); near(w1.rot, 0);
});

test('sampleShapePath samples straight segments and cubic handles safely', () => {
  assert.deepStrictEqual(T.sampleShapePath([]), []);
  const line = T.sampleShapePath([[0, 0], [10, 0], [10, 10]]);
  assert.strictEqual(line.length, 3);
  assert.deepStrictEqual(line[0], { x: 0, y: 0 });
  assert.deepStrictEqual(line[2], { x: 10, y: 10 });
  const curve = T.sampleShapePath([[0, 0, 0, 0, 0, 0, 10, 0], [20, 0, 0, 0, 0, 0, 0, 0]], { stepsPerSegment: 5 });
  assert.strictEqual(curve.length, 6);
  assert.ok(curve.some(p => Math.abs(p.y) > 0.1));
  assert.ok(curve.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
  const big = [];
  for (let i = 0; i < 500; i++) big.push({ x: i, y: Math.sin(i) * 5 });
  const capped = T.normalizePathPoints(big, 50);
  assert.strictEqual(capped.length, 50);
  assert.ok(T.normalizePathPoints([[0, 0]], 300).length === 0);
  assert.strictEqual(T.normalizePathPoints('bad', 10).length, 0);
});

test('attachPathFromShape centers relative points and pathPoint fits width/tangent', () => {
  const att = T.attachPathFromShape({ p: [[0, 0], [20, 0]] });
  assert.ok(att);
  near(att.x, 10); near(att.y, 0); near(att.length, 20);
  assert.deepStrictEqual(att.points, [{ x: -10, y: 0 }, { x: 10, y: 0 }]);
  const mid = T.pathPoint(att.points, 0, 0);
  near(mid.x, 0); near(mid.y, 0, 1e-9); near(mid.rot, 0); near(mid.len, 20);
  const left = T.pathPoint(att.points, -5, 0);
  near(left.x, -5); near(left.y, 0);
  const fit = T.pathPoint(att.points, -10, 40); // total text width 40 > path 20: offsets halved*0.98
  assert.ok(fit.x > -6 && fit.x < -4);
  const corner = T.pathPoint([[0, 0], [10, 0], [10, 10], [0, 10]], 0, 0);
  near(corner.x, 10); near(corner.y, 5, 1e-6);
  assert.strictEqual(T.attachPathFromShape([[0, 0], [0, 0]]), null);
  const markup = T.pathBrushMarkup(att.points);
  assert.ok(markup.startsWith('<path d="M '));
  assert.strictEqual(T.pathBrushMarkup([[1, 1]]), '');
});

test('embedded font records sanitize, dedupe, cap and emit @font-face css', () => {
  const good = { family: 'AvaEmbedded_Test_1', name: 'Test <Font>', mime: 'font/ttf', bytes: 1234, dataUrl: 'data:font/ttf;base64,AAEAAAAL' };
  const rec = T.sanitizeFontRecord(good);
  assert.deepStrictEqual(rec, { family: 'AvaEmbedded_Test_1', name: 'Test <Font>', mime: 'font/ttf', bytes: 1234, dataUrl: good.dataUrl });
  assert.strictEqual(T.sanitizeFontRecord({ family: 'bad"family', dataUrl: good.dataUrl }), null);
  assert.strictEqual(T.sanitizeFontRecord({ family: 'Ok', dataUrl: 'data:text/plain;base64,AAAA' }), null);
  assert.strictEqual(T.sanitizeFontRecord({ family: 'Ok', dataUrl: 'data:font/ttf,raw' }), null);
  const inferred = T.sanitizeFontRecord({ family: 'Infer', dataUrl: 'data:font/woff;base64,AAAA' });
  assert.strictEqual(inferred.mime, 'font/woff');
  assert.strictEqual(inferred.name, 'Infer');
  const list = T.sanitizeFonts([good, good, { family: 'Second', dataUrl: 'data:font/otf;base64,AAAA' }, { family: 'bad family', dataUrl: good.dataUrl }]);
  assert.strictEqual(list.length, 2);
  const ten = [];
  for (let i = 0; i < 12; i++) ten.push({ family: 'F' + i, dataUrl: 'data:font/ttf;base64,AAAA' });
  assert.strictEqual(T.sanitizeFonts(ten).length, 8);
  const css = T.fontCss(good);
  assert.ok(css.includes('font-family:"AvaEmbedded_Test_1"'));
  assert.ok(css.includes('format("truetype")'));
  assert.ok(css.includes(good.dataUrl));
  assert.strictEqual(T.fontCss({ family: 'Bad"Name', dataUrl: good.dataUrl }), '');
  assert.strictEqual(T.fontFormat('font/woff2'), 'woff2');
  assert.strictEqual(T.fontFormat('font/otf'), 'opentype');
});

console.log('\nTEXT ANIM PASS 2: ' + passed + '/' + passed + ' passed');
