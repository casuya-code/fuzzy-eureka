const assert = require('assert');
const T = require('../js/app/52-rig-templates.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}
function near(a, b, eps) { assert.ok(Math.abs(a - b) <= (eps == null ? 1e-6 : eps), a + ' != ' + b); }

test('builtin catalog includes humanoid, quadruped, bird and spider with valid specs', () => {
  const ids = T.builtins.map(b => b.id);
  assert.deepStrictEqual(ids, ['humanoid', 'quadruped', 'bird', 'spider']);
  const bird = T.builtInSpec('bird'), spider = T.builtInSpec('spider');
  assert.ok(bird && spider);
  assert.strictEqual(T.validateTemplate(bird).ok, true);
  assert.strictEqual(T.validateTemplate(spider).ok, true);
  assert.ok(Object.keys(bird.bones).length >= 14);
  assert.ok(Object.keys(spider.bones).length >= 25);
  assert.strictEqual(bird.baseType, 'bones');
  assert.strictEqual(spider.baseType, 'bones');
  assert.strictEqual(T.builtInSpec('humanoid'), null);
});

test('instantiateTemplate scales normalized joints and bone metadata', () => {
  const tpl = T.builtInSpec('bird');
  const p = T.instantiateTemplate(tpl, { cx: 500, cy: 300, s: 100, scale: 1 });
  assert.ok(p && p.template === 'bones');
  near(p.j.hip.x, 500); near(p.j.hip.y, 300);
  near(p.j.head.x, 602); near(p.j.head.y, 244);
  assert.ok(p.bones.wingL2 && p.bones.wingL2.parent === 'wingL1');
  near(p.bones.head.len, Math.hypot(p.j.head.x - p.j.neck.x, p.j.head.y - p.j.neck.y));
  const p2 = T.instantiateTemplate(tpl, { cx: 500, cy: 300, s: 100, scale: 2 });
  near(p2.j.head.x - 500, (p.j.head.x - 500) * 2);
  assert.strictEqual(p2.scale, 2);
  near(p2.bones.wingL2.len, p.bones.wingL2.len * 2);
});

test('captureTemplate normalizes around canvas center and round-trips positions', () => {
  const W = 960, H = 540, s = Math.min(W, H) * 0.18;
  const pose = {
    template: 'quadruped', stroke: '#123456', width: 9,
    j: { hip: { x: 480 - s * 0.5, y: 270 - s * 0.2 }, head: { x: 480 + s, y: 270 - s * 0.5 }, leg: { x: 480 + s * 0.4, y: 270 + s * 0.8 } },
    bones: { head: { parent: 'hip', minRot: -60, maxRot: 60, radius: 40 }, leg: { parent: 'hip', minRot: -70, maxRot: 70, radius: 30 } }
  };
  pose.bones.head.len = Math.hypot(pose.j.head.x - pose.j.hip.x, pose.j.head.y - pose.j.hip.y);
  pose.bones.leg.len = Math.hypot(pose.j.leg.x - pose.j.hip.x, pose.j.leg.y - pose.j.hip.y);
  const tpl = T.captureTemplate('My Quad', pose, { W, H });
  assert.ok(tpl);
  assert.strictEqual(tpl.id, 'custom-my-quad');
  assert.strictEqual(tpl.name, 'My Quad');
  assert.strictEqual(tpl.baseType, 'quadruped');
  assert.strictEqual(tpl.builtin, false);
  near(tpl.joints.hip.x, -0.5, 1e-4); near(tpl.joints.hip.y, -0.2, 1e-4);
  near(tpl.joints.head.x, 1, 1e-4);
  near(tpl.bones.head.len, Math.hypot(tpl.joints.head.x - tpl.joints.hip.x, tpl.joints.head.y - tpl.joints.hip.y), 1e-3);
  const back = T.instantiateTemplate(tpl, { cx: W / 2, cy: H / 2, s });
  for (const k of ['hip', 'head', 'leg']) {
    near(back.j[k].x, pose.j[k].x, 0.02);
    near(back.j[k].y, pose.j[k].y, 0.02);
  }
  assert.ok(back.bones.head && back.bones.head.parent === 'hip');
  near(back.bones.head.radius, 40, 0.05);
});

test('captureTemplate preserves custom base render type and falls back to humanoid', () => {
  const pose = { template: 'bones', j: { hip: { x: 480, y: 270 }, head: { x: 520, y: 220 } }, bones: { head: { parent: 'hip' } } };
  assert.strictEqual(T.captureTemplate('Bird Clone', pose, { W: 960, H: 540 }).baseType, 'bones');
  const human = { j: { hip: { x: 480, y: 270 }, head: { x: 480, y: 200 } } };
  const t = T.captureTemplate('Plain', human, { W: 960, H: 540 });
  assert.strictEqual(t.baseType, 'humanoid');
  assert.strictEqual(T.instantiateTemplate(t, { cx: 0, cy: 0, s: 10 }).template, undefined);
});

test('validateTemplate rejects malformed data and sanitize clamps values', () => {
  assert.strictEqual(T.validateTemplate(null).ok, false);
  assert.strictEqual(T.validateTemplate({ name: '', joints: { hip: { x: 0, y: 0 }, head: { x: 0, y: 1 } } }).ok, false);
  assert.strictEqual(T.validateTemplate({ name: 'X', joints: { head: { x: 0, y: 1 } } }).ok, false);
  assert.strictEqual(T.validateTemplate({ name: 'X', joints: { hip: { x: 0, y: 0 }, head: { x: 'a', y: 1 } } }).ok, false);
  const badParent = T.validateTemplate({ name: 'X', joints: { hip: { x: 0, y: 0 }, head: { x: 0, y: 1 }, arm: { x: 1, y: 0 } }, bones: { arm: { parent: 'nope' } } });
  assert.strictEqual(badParent.ok, false);
  const self = T.validateTemplate({ name: 'X', joints: { hip: { x: 0, y: 0 }, head: { x: 0, y: 1 }, arm: { x: 1, y: 0 } }, bones: { arm: { parent: 'arm' } } });
  assert.strictEqual(self.ok, false);
  const cyc = T.validateTemplate({ name: 'X', joints: { hip: { x: 0, y: 0 }, head: { x: 0, y: 1 }, a: { x: 1, y: 0 }, b: { x: 0, y: 0 } }, bones: { a: { parent: 'b' }, b: { parent: 'a' } } });
  assert.strictEqual(cyc.ok, false);
  const ok = T.validateTemplate({ name: ' Clamped ', id: 'bad id!', baseType: 'weird', joints: { hip: { x: 99, y: -99 }, head: { x: 0, y: 1 } }, bones: { head: { parent: 'hip', minRot: -999, maxRot: 999, radius: 5000 } } });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.template.name, 'Clamped');
  assert.strictEqual(ok.template.baseType, 'bones');
  assert.strictEqual(ok.template.id, 'badid');
  near(ok.template.joints.hip.x, 10); near(ok.template.joints.hip.y, -10);
  near(ok.template.bones.head.minRot, -360); near(ok.template.bones.head.maxRot, 360); near(ok.template.bones.head.radius, 4);
});

test('applyTemplateToPose anchors at current hip, keeps style and preserves rig scale', () => {
  const cur = {
    stroke: '#abcdef', width: 11, head: 'ring', scale: 1.5, pole: { lEl: -1 },
    j: { hip: { x: 120, y: 340 }, head: { x: 120, y: 240 }, lKn: { x: 80, y: 400 } }
  };
  const tpl = T.builtInSpec('spider');
  const pose = T.applyTemplateToPose(tpl, cur, { W: 960, H: 540 });
  assert.ok(pose);
  near(pose.j.hip.x, 120); near(pose.j.hip.y, 340);
  assert.strictEqual(pose.template, 'bones');
  assert.strictEqual(pose.stroke, '#abcdef');
  assert.strictEqual(pose.width, 11);
  assert.strictEqual(pose.head, 'ring');
  assert.strictEqual(pose.scale, 1.5);
  assert.deepStrictEqual(pose.pole, { lEl: -1 });
  const s = Math.min(960, 540) * 0.18 * 1.5;
  near(pose.j.head.x, 120 + tpl.joints.head.x * s, 0.02);
  near(pose.j.head.y, 340 + (tpl.joints.head.y - tpl.joints.hip.y) * s, 0.02);
  assert.strictEqual(T.applyTemplateToPose(tpl, null, { W: 960, H: 540 }), null);
});

test('exportPack/parseImport handle pack JSON, arrays, invalid entries and duplicates', () => {
  const a = T.captureTemplate('Alpha', { j: { hip: { x: 480, y: 270 }, head: { x: 480, y: 200 } } }, { W: 960, H: 540 });
  const b = T.captureTemplate('Beta', { template: 'bones', j: { hip: { x: 480, y: 270 }, head: { x: 520, y: 220 } }, bones: { head: { parent: 'hip' } } }, { W: 960, H: 540 });
  const pack = T.exportPack([a, b]);
  assert.strictEqual(pack.format, 'flipbook-rig-templates');
  assert.strictEqual(pack.version, 1);
  assert.strictEqual(pack.templates.length, 2);
  const parsed = T.parseImport(JSON.stringify(pack));
  assert.strictEqual(parsed.ok, true);
  assert.strictEqual(parsed.templates.length, 2);
  const arr = T.parseImport([a, { name: 'Bad' }, a]);
  assert.strictEqual(arr.templates.length, 1);
  assert.strictEqual(arr.skipped, 2);
  assert.strictEqual(T.parseImport('{bad json').ok, false);
  assert.strictEqual(T.parseImport({ format: 'other', templates: [a] }).ok, false);
  assert.strictEqual(T.parseImport({}).ok, false);
});

test('mergeTemplates skips duplicates by name, supports overwrite keeping id, avoids id collisions', () => {
  const a = T.captureTemplate('Alpha', { j: { hip: { x: 480, y: 270 }, head: { x: 480, y: 200 } } }, { W: 960, H: 540 });
  const a2 = T.captureTemplate('alpha', { j: { hip: { x: 480, y: 270 }, head: { x: 500, y: 200 } } }, { W: 960, H: 540, id: 'other-id' });
  const r1 = T.mergeTemplates([a], [a2], {});
  assert.strictEqual(r1.added, 0); assert.strictEqual(r1.skipped, 1);
  assert.strictEqual(r1.templates[0].id, 'custom-alpha');
  near(r1.templates[0].joints.head.x, 0, 1e-4);
  const r2 = T.mergeTemplates([a], [a2], { overwrite: true });
  assert.strictEqual(r2.replaced, 1);
  assert.strictEqual(r2.templates[0].id, 'custom-alpha');
  near(r2.templates[0].joints.head.x, 20 / 97.2, 1e-4);
  const b = T.captureTemplate('Beta', { j: { hip: { x: 480, y: 270 }, head: { x: 480, y: 200 } } }, { W: 960, H: 540, id: 'custom-alpha' });
  const r3 = T.mergeTemplates([a], [b], {});
  assert.strictEqual(r3.added, 1);
  assert.strictEqual(r3.templates[1].id, 'custom-alpha-2');
  const many = [];
  for (let i = 0; i < 80; i++) many.push({ name: 'T' + i, joints: { hip: { x: 0, y: 0 }, head: { x: 0, y: 1 } }, bones: {} });
  assert.strictEqual(T.exportPack(many).templates.length, T.maxCustom);
});

test('poseFor uses deps for humanoid/quadruped and builds bird/spider/custom templates', () => {
  let called = 0;
  const deps = { W: 960, H: 540, defRig: (sc) => { called++; return { j: { hip: { x: 10 * sc, y: 20 * sc }, head: { x: 10, y: 0 } } }; }, defQuadruped: (sc) => ({ template: 'quadruped', j: { hip: { x: 1, y: 2 }, head: { x: 3, y: 4 } } }) };
  assert.strictEqual(T.poseFor('humanoid', 2, deps).j.hip.x, 20);
  assert.strictEqual(T.poseFor('quadruped', 1, deps).template, 'quadruped');
  assert.strictEqual(called, 1);
  const bird = T.poseFor('bird', 1, deps);
  assert.strictEqual(bird.template, 'bones');
  assert.ok(bird.bones && bird.j.wingL1);
  const spider = T.poseFor('spider', 1, deps);
  assert.ok(spider.bones && spider.j.legL1c && spider.j.legR4c);
  assert.strictEqual(T.poseFor('does-not-exist', 1, deps), null);
});

console.log('\nRIG TEMPLATES: ' + passed + '/' + passed + ' passed');
