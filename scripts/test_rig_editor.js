const assert = require('assert');
const RE = require('../js/app/49-rig-editor.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}

function basePose() {
  return {
    j: {
      hip: { x: 100, y: 100 },
      a: { x: 140, y: 80 },
      b: { x: 190, y: 60 },
      c: { x: 230, y: 40 }
    },
    bones: {
      a: { parent: 'hip', minRot: -90, maxRot: 90, radius: 60 },
      b: { parent: 'a', minRot: -45, maxRot: 45, radius: 40 },
      c: { parent: 'b', minRot: -180, maxRot: 180, radius: 30 }
    },
    poleTargets: { b: { x: 10, y: 20 } }
  };
}

test('buildHierarchy lists roots before descendants with depth', () => {
  const h = RE.buildHierarchy(basePose());
  assert.deepStrictEqual(h.map(e => e.name), ['a', 'b', 'c']);
  assert.deepStrictEqual(h.map(e => e.depth), [0, 1, 2]);
  assert.deepStrictEqual(h[0].children, ['b']);
});

test('setBoneParent rejects self, missing and cycles; accepts valid reparent', () => {
  const p = basePose();
  assert.strictEqual(RE.setBoneParent(p, 'a', 'a').ok, false);
  assert.strictEqual(RE.setBoneParent(p, 'a', 'missing').ok, false);
  assert.strictEqual(RE.setBoneParent(p, 'a', 'c').ok, false); // c is descendant of a
  assert.ok(RE.wouldCreateCycle(p, 'a', 'c'));
  const ok = RE.setBoneParent(p, 'c', 'a');
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(p.bones.c.parent, 'a');
  assert.ok(Math.abs(p.bones.c.len - Math.hypot(230 - 140, 40 - 80)) < 1e-6);
  const root = RE.setBoneParent(p, 'a', null);
  assert.strictEqual(root.ok, true);
  assert.strictEqual(p.bones.a.parent, null);
});

test('validateHierarchy reports missing joint/parent and cycle', () => {
  const p = basePose();
  assert.strictEqual(RE.validateHierarchy(p).ok, true);
  p.j.b = null;
  p.bones.a.parent = 'ghost';
  p.bones.c.parent = 'c';
  const v = RE.validateHierarchy(p);
  assert.strictEqual(v.ok, false);
  const types = v.issues.map(i => i.type).sort();
  assert.ok(types.includes('missing-joint'));
  assert.ok(types.includes('missing-parent'));
  assert.ok(types.includes('self-parent'));
  const cyc = basePose();
  cyc.bones.a.parent = 'c';
  assert.ok(RE.validateHierarchy(cyc).issues.some(i => i.type === 'cycle'));
});

test('renameBone updates joint/meta, child parents, pole target and weight maps', () => {
  const p = basePose();
  const shapes = [{ p: [[0, 0], [10, 10]], boneWeights: { b: [0.2, 0.8] } }];
  const res = RE.renameBone(p, 'b', 'spine2');
  assert.strictEqual(res.ok, true);
  assert.ok(!p.j.b && p.j.spine2);
  assert.ok(!p.bones.b && p.bones.spine2);
  assert.strictEqual(p.bones.c.parent, 'spine2');
  assert.ok(!p.poleTargets.b && p.poleTargets.spine2);
  assert.strictEqual(RE.renameBoneWeightsInShapes(shapes, 'b', 'spine2'), 1);
  assert.deepStrictEqual(shapes[0].boneWeights.spine2, [0.2, 0.8]);
  assert.ok(!shapes[0].boneWeights.b);
  assert.strictEqual(RE.renameBone(p, 'spine2', 'a').ok, false); // duplicate existing
  assert.strictEqual(RE.renameBone(p, 'spine2', '').ok, false);
});

test('deleteBoneSubtree removes descendants and their weight keys', () => {
  const p = basePose();
  const res = RE.deleteBoneSubtree(p, 'a');
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual(res.removed.slice().sort(), ['a', 'b', 'c']);
  assert.ok(!p.j.a && !p.j.b && !p.j.c);
  assert.deepStrictEqual(Object.keys(p.bones), []);
  assert.ok(!p.poleTargets.b);
  const shapes = [{ p: [[0, 0]], boneWeights: { a: [1], b: [0.5], keep: [1] } }];
  assert.strictEqual(RE.deleteBoneWeightsFromShapes(shapes, res.removed), 2);
  assert.deepStrictEqual(Object.keys(shapes[0].boneWeights), ['keep']);
});

test('paintWeights supports smooth/linear/sharp/constant falloff + paint modes on shape.p', () => {
  const shapes = [{ p: [[0, 0], [20, 0], [100, 0]], closed: false }];
  // replace smooth: center = value, mid falloff between, outside untouched
  let r = RE.paintWeights(shapes, 'a', 0, 0, 50, 1, { mode: 'replace', falloff: 'smooth' });
  assert.ok(r.changed >= 2);
  const w = shapes[0].boneWeights.a;
  assert.ok(Math.abs(w[0] - 1) < 1e-6);
  assert.ok(w[1] > 0.5 && w[1] < 1);
  assert.strictEqual(w[2], 0);
  // subtract lowers only touched points (outside radius must not create/alter)
  const apply = (mode, falloff, value, x = 0, radius = 100) => {
    const sh = [{ p: [[0, 0], [50, 0], [200, 0]] }];
    RE.paintWeights(sh, 'a', x, 0, radius, 0.8, { mode: 'replace', falloff: 'constant' });
    RE.paintWeights(sh, 'a', x, 0, radius, value, { mode, falloff });
    return sh[0].boneWeights.a;
  };
  const addW = apply('add', 'linear', 0.5, 0, 100);
  assert.ok(addW[0] > 0.8 && addW[1] > 0.8 && Math.abs(addW[2] - 0) < 1e-6);
  const subW = apply('subtract', 'linear', 0.5, 0, 100);
  assert.ok(subW[0] < 0.8 && subW[1] < 0.8);
  const maxW = apply('max', 'linear', 0.2, 0, 100);
  assert.ok(Math.abs(maxW[0] - 0.8) < 1e-6);
  // falloff ordering at same distance
  const vals = ['constant', 'linear', 'sharp', 'soft', 'smooth'].map(f => +RE.falloffValue(f, 0.25).toFixed(6));
  const constV = vals[0], lin = vals[1], sharp = vals[2], soft = vals[3], smooth = vals[4];
  assert.strictEqual(constV, 1);
  assert.ok(smooth > lin && lin > soft && soft > sharp);
  assert.strictEqual(RE.falloffValue('smooth', 1), 0);
});

test('normalizeWeights + limitInfluences cap influences and sum to 1 per point', () => {
  const shapes = [{
    p: [[0, 0], [10, 0]],
    boneWeights: { a: [0.5, 0.2], b: [0.3, 0.2], c: [0.1, 0.2], d: [0.05, 0.2], e: [0.05, 0.2] }
  }];
  const n = RE.limitInfluences(shapes, 4);
  assert.strictEqual(n, 2);
  const bw = shapes[0].boneWeights;
  for (let i = 0; i < 2; i++) {
    let sum = 0, count = 0;
    for (const k of Object.keys(bw)) { sum += bw[k][i]; if (bw[k][i] > 0) count++; }
    assert.ok(Math.abs(sum - 1) < 1e-5, 'sum at point ' + i + ' = ' + sum);
    assert.ok(count <= 4, 'influences at point ' + i + ' = ' + count);
  }
  assert.ok(bw.a[0] > 0 && bw.b[0] > 0 && bw.c[0] > 0); // strongest influences kept
});

test('limitInfluences keeps the strongest influences per point', () => {
  const shapes = [{
    p: [[0, 0]],
    boneWeights: { a: [0.5], b: [0.3], c: [0.1], d: [0.05], e: [0.05] }
  }];
  RE.limitInfluences(shapes, 4);
  const bw = shapes[0].boneWeights;
  assert.ok(bw.a[0] > 0 && bw.b[0] > 0 && bw.c[0] > 0);
  assert.strictEqual(bw.e[0], 0); // lowest dropped
  let sum = bw.a[0] + bw.b[0] + bw.c[0] + bw.d[0] + bw.e[0];
  assert.ok(Math.abs(sum - 1) < 1e-5);
});

test('smoothWeights averages neighbors and works with closed shapes', () => {
  const open = [{ p: [[0, 0], [10, 0], [20, 0]], boneWeights: { a: [1, 0, 0] }, closed: false }];
  const ch = RE.smoothWeights(open, 'a', 1, 0.5);
  assert.ok(ch > 0);
  const w = open[0].boneWeights.a;
  assert.ok(w[0] < 1 && w[0] > 0.5);
  assert.ok(w[1] > 0 && w[1] < 0.5);
  assert.strictEqual(w[2], 0);
  const closed = [{ p: [[0, 0], [10, 0], [20, 0], [30, 0]], boneWeights: { a: [1, 0, 0, 0] }, closed: true }];
  RE.smoothWeights(closed, 'a', 1, 0.5);
  assert.ok(closed[0].boneWeights.a[0] < 1);
  assert.ok(closed[0].boneWeights.a[3] > 0); // wrap-around neighbor from closed path
});

test('autoWeights uses distance-to-segment, normalizes, and supports legacy points array', () => {
  const p = basePose();
  const shapes = [
    { p: [[145, 80], [180, 65], [500, 500]] },
    { points: [[190, 60], [505, 505]] }
  ];
  const res = RE.autoWeights(p, shapes);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.shapes, 2);
  assert.ok(shapes[0].boneWeights.a[0] > 0.3);
  assert.ok(shapes[0].boneWeights.a[0] > shapes[0].boneWeights.a[2]);
  // normalized sum per point
  for (const sh of shapes) {
    const pts = sh.p || sh.points;
    for (let i = 0; i < pts.length; i++) {
      let sum = 0;
      for (const k of Object.keys(sh.boneWeights)) sum += sh.boneWeights[k][i] || 0;
      if (sum > 0) assert.ok(Math.abs(sum - 1) < 1e-5, 'weight sum ' + sum);
    }
  }
});

test('weightStats and weightColor + drawWeightOverlay draw node heatmap', () => {
  const shapes = [{
    p: [[0, 0], [10, 0], [20, 0]],
    boneWeights: { a: [1, 0.5, 0] }
  }];
  const st = RE.weightStats(shapes, 'a');
  assert.deepStrictEqual([st.points, st.weighted, st.max, st.min, st.avg, st.maxBones], [3, 2, 1, 0.5, 0.75, 1]);
  assert.strictEqual(RE.weightColor(0), 'rgb(43,108,255)');
  assert.strictEqual(RE.weightColor(0.5), 'rgb(255,209,102)');
  assert.strictEqual(RE.weightColor(1), 'rgb(255,59,48)');
  let arcs = 0, texts = 0;
  const ctx = {
    save() {}, restore() {}, beginPath() {}, fill() {}, stroke() {},
    arc() { arcs++; }, fillText() { texts++; }
  };
  const drew = RE.drawWeightOverlay(ctx, shapes, 'a', { labels: true, allLabels: true });
  assert.strictEqual(drew, 3);
  assert.strictEqual(arcs, 3);
  assert.strictEqual(texts, 6); // shadow + foreground text per label
});

console.log('RIG EDITOR TESTS: ' + passed + '/' + passed + ' passed');
