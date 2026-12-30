const assert = require('assert');
const W = require('../js/app/51-warp-mesh.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}
function near(a, b, eps) { assert.ok(Math.abs(a - b) <= (eps == null ? 1e-6 : eps), a + ' != ' + b); }

test('createGrid builds dimensioned zero-offset grid and clamps size', () => {
  const g = W.createGrid(3, 2, 300, 150);
  assert.strictEqual(g.on, true);
  assert.strictEqual(g.showGrid, true);
  assert.strictEqual(g.cols, 3);
  assert.strictEqual(g.rows, 2);
  assert.strictEqual(g.pts.length, 12);
  assert.deepStrictEqual(g.pts[0], { sx: 0, sy: 0, dx: 0, dy: 0, pinned: false });
  near(g.pts[3].sx, 300); near(g.pts[3].sy, 0);
  near(g.pts[11].sx, 300); near(g.pts[11].sy, 150);
  assert.ok(g.pts.every(p => p.dx === 0 && p.dy === 0 && p.pinned === false));
  assert.strictEqual(W.createGrid(99, 0, 300, 150).cols, W.MAX_GRID);
  assert.strictEqual(W.createGrid(99, 0, 300, 150).rows, 1);
});

test('normalizeWarp fills missing metadata, preserves pins, rejects malformed and handles corners', () => {
  const raw = { on: true, cols: 2, rows: 1, showGrid: true, pts: [
    { dx: 3, dy: 4, pinned: true }, {}, {}, {}, {}, {}
  ] };
  const n = W.normalizeWarp(raw, 200, 100);
  assert.strictEqual(n.pts.length, 6);
  near(n.pts[0].sx, 0); near(n.pts[0].sy, 0); assert.strictEqual(n.pts[0].pinned, true);
  near(n.pts[2].sx, 200); near(n.pts[5].sy, 100);
  assert.strictEqual(n.on, true); assert.strictEqual(n.showGrid, true);
  const s = W.serialize(raw, 200, 100);
  assert.notStrictEqual(s, n);
  s.pts[0].dx = 99; assert.strictEqual(W.normalizeWarp(raw, 200, 100).pts[0].dx, 3);
  assert.strictEqual(W.normalizeWarp({ cols: 2, rows: 2, pts: [{ dx: 0, dy: 0 }] }, 200, 100), null);
  assert.strictEqual(W.normalizeWarp({}, 200, 100), null);
  assert.strictEqual(W.normalizeWarp(null, 200, 100), null);
  const c = W.normalizeWarp({ on: true, tl: [-5, -2], tr: [5], bl: [0, 4], br: [6, 8] }, 200, 100);
  assert.strictEqual(c.cols, undefined);
  assert.deepStrictEqual(c.tl, [-5, -2]);
  assert.deepStrictEqual(c.tr, [5, 0]);
  assert.deepStrictEqual(c.bl, [0, 4]);
});

test('resampleGrid preserves existing node offsets and bilinearly samples new nodes', () => {
  const g = W.createGrid(2, 2, 200, 100); // 3x3 points -> old corner/mid/corner offsets
  g.pts[0].dx = 10; g.pts[2].dx = 30; g.pts[4].dx = 20;
  g.pts[6].dx = 30; g.pts[8].dx = 10;
  const r = W.resampleGrid(g, 4, 4, 200, 100); // 5x5 points
  assert.strictEqual(r.cols, 4); assert.strictEqual(r.rows, 4);
  assert.strictEqual(r.pts.length, 25);
  // New nodes at even columns/rows align with old 2x2 nodes (5 points per row).
  near(r.pts[0].dx, 10);
  near(r.pts[4].dx, 30);
  near(r.pts[12].dx, 20); // old center (1,1)
  near(r.pts[20].dx, 30);
  near(r.pts[24].dx, 10);
  // New node (1,0) is halfway between old (0,0)=10 and old (0.5,0)=0.
  near(r.pts[1].dx, 5);
  // New node (3,0) is halfway between old (0.5,0)=0 and old (1,0)=30.
  near(r.pts[3].dx, 15);
  // New node (1,1) is bilinear over old (0.5,0.5) = (10+0+0+20)/4 = 7.5.
  near(r.pts[6].dx, 7.5);
  near(r.pts[6].sx, 50); near(r.pts[6].sy, 25);
});

test('resampleGrid carries pinned points to nearest nodes and converts 4-corner warp', () => {
  const g = W.createGrid(2, 2, 200, 100);
  g.pts[0].pinned = true; g.pts[8].pinned = true;
  g.pts[0].dx = 12; g.pts[8].dx = -4;
  const up = W.resampleGrid(g, 4, 4, 200, 100);
  assert.strictEqual(up.pts[0].pinned, true);
  assert.strictEqual(up.pts[24].pinned, true);
  near(up.pts[0].dx, 12); near(up.pts[24].dx, -4);
  const down = W.resampleGrid(g, 1, 1, 200, 100);
  assert.strictEqual(down.pts.length, 4);
  assert.strictEqual(down.pts[0].pinned, true);
  assert.strictEqual(down.pts[3].pinned, true);
  const c = W.resampleGrid({ on: true, tl: [-20, -10], tr: [20, -10], bl: [-20, 10], br: [20, 10] }, 2, 2, 200, 100);
  assert.strictEqual(c.cols, 2); assert.strictEqual(c.rows, 2);
  near(c.pts[0].dx, -20); near(c.pts[0].dy, -10);
  near(c.pts[4].dx, 0); near(c.pts[4].dy, 0);
  near(c.pts[8].dx, 20); near(c.pts[8].dy, 10);
});

test('hitPoint finds the nearest destination point within tolerance', () => {
  const g = W.createGrid(2, 2, 200, 100);
  g.pts[4].dx = 10; g.pts[4].dy = -5; // source (100,50) -> dest (110,45)
  assert.strictEqual(W.hitPoint(g, 111, 46, 200, 100, 5), 4);
  assert.strictEqual(W.hitPoint(g, 200, 100, 200, 100, 5), 8);
  assert.strictEqual(W.hitPoint(g, 10, 10, 200, 100, 5), -1);
  const pts = W.listPoints(g, 200, 100);
  near(pts[4].x, 110); near(pts[4].y, 45); assert.strictEqual(pts[4].col, 1); assert.strictEqual(pts[4].row, 1);
});

test('dragPoint moves unpinned points from drag base and refuses pinned points', () => {
  const g = W.createGrid(1, 1, 100, 100);
  g.on = false; g.showGrid = false;
  let r = W.dragPoint(g, 0, { x: 0, y: 0 }, { dx: 2, dy: 3 }, { x: 7, y: -1 });
  assert.strictEqual(r.ok, true);
  near(g.pts[0].dx, 9); near(g.pts[0].dy, 2);
  assert.strictEqual(g.on, true); assert.strictEqual(g.showGrid, true);
  g.pts[0].pinned = true;
  r = W.dragPoint(g, 0, { x: 0, y: 0 }, { dx: 9, dy: 2 }, { x: 50, y: 50 });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.pinned, true);
  near(g.pts[0].dx, 9); near(g.pts[0].dy, 2);
  assert.strictEqual(W.dragPoint(g, 99, { x: 0, y: 0 }, { dx: 0, dy: 0 }, { x: 1, y: 1 }).ok, false);
});

test('setPin toggles pins and clearPins clears every pin', () => {
  const g = W.createGrid(1, 1, 100, 100);
  let r = W.setPin(g, 2);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.pinned, true); assert.strictEqual(g.pts[2].pinned, true);
  r = W.setPin(g, 2); assert.strictEqual(r.pinned, false);
  W.setPin(g, 1, true); W.setPin(g, 3, true);
  assert.strictEqual(W.clearPins(g), 2);
  assert.ok(g.pts.every(p => p.pinned === false));
  assert.strictEqual(W.setPin(g, -1).ok, false);
});

test('smoothMesh relaxes a spike while keeping pinned points fixed', () => {
  const g = W.createGrid(3, 3, 300, 300); // 4x4 points, center index 5
  g.pts[5].dx = 30;
  let r = W.smoothMesh(g, 1, {});
  assert.strictEqual(r.ok, true);
  assert.ok(r.moved > 0);
  near(g.pts[5].dx, 0, 1e-6); // center's 4 neighbors are all 0 -> averages to 0
  assert.ok(g.pts[1].dx > 0, 'neighbor should pick up part of spike');

  const p = W.createGrid(3, 3, 300, 300);
  p.pts[5].dx = 30; p.pts[5].pinned = true;
  const beforePin = p.pts[5].dx;
  W.smoothMesh(p, 2, {});
  near(p.pts[5].dx, beforePin);
  assert.ok(p.pts[1].dx > 0);
  assert.strictEqual(W.smoothMesh({ cols: 2, rows: 2, pts: [] }, 1).ok, false);
});

test('validateWarp accepts valid grid and 4-corner warps', () => {
  const g = W.validateWarp(W.createGrid(3, 2, 300, 150), 300, 150);
  assert.strictEqual(g.ok, true);
  assert.strictEqual(g.points, 12); assert.strictEqual(g.triangles, 12); assert.strictEqual(g.pinned, 0);
  assert.deepStrictEqual(g.issues, []);
  const g2 = W.createGrid(1, 1, 100, 100); g2.pts[2].pinned = true;
  const r2 = W.validateWarp(g2, 100, 100);
  assert.strictEqual(r2.ok, true); assert.strictEqual(r2.pinned, 1); assert.strictEqual(r2.triangles, 2);
  const c = W.validateWarp({ tl: [0, 0], tr: [10, 0], bl: [0, 10], br: [10, 10] }, 100, 100);
  assert.strictEqual(c.ok, true); assert.strictEqual(c.triangles, 8);
});

test('validateWarp reports malformed points, bad counts, degenerate triangles and bad corners', () => {
  let v = W.validateWarp({ cols: 2, rows: 2, pts: [{ dx: 0, dy: 0 }] }, 100, 100);
  assert.strictEqual(v.ok, false);
  assert.ok(v.issues.some(i => i.type === 'point-count'));
  v = W.validateWarp({ cols: 1, rows: 1, pts: [{ dx: NaN, dy: 0 }, { dx: 0, dy: 0 }, { dx: 0, dy: 0 }, { dx: 0, dy: 0 }] }, 100, 100);
  assert.strictEqual(v.ok, false);
  assert.ok(v.issues.some(i => i.type === 'bad-point' && i.index === 0));
  const deg = W.createGrid(1, 1, 100, 100);
  deg.pts[2].dy = -100; deg.pts[3].dy = -100; // collapses the bottom edge onto the top edge
  v = W.validateWarp(deg, 100, 100);
  assert.strictEqual(v.ok, false);
  assert.ok(v.degenerate >= 2);
  assert.ok(v.issues.some(i => i.type === 'degenerate-triangle'));
  v = W.validateWarp({ tl: [0, 0], tr: [1, 1] }, 100, 100);
  assert.strictEqual(v.ok, false);
  assert.strictEqual(v.issues.filter(i => i.type === 'bad-corner').length, 2);
  assert.strictEqual(W.validateWarp(null).ok, false);
});

test('bindToBones applies envelope delta with strength and skips pinned points', () => {
  let calls = 0;
  const deform = (pts, before, after) => { calls++; return pts.map(p => [p[0] + 20, p[1] + 10, 1]); };
  const g = W.createGrid(2, 2, 200, 100);
  g.pts[0].pinned = true;
  let r = W.bindToBones(g, { j: {} }, { j: {} }, { W: 200, H: 100, deformFn: deform });
  assert.strictEqual(r.ok, true); assert.strictEqual(calls, 1);
  assert.strictEqual(r.pinned, 1); assert.strictEqual(r.moved, 8);
  near(r.warp.pts[0].dx, 0); near(r.warp.pts[0].dy, 0);
  near(r.warp.pts[1].dx, 20); near(r.warp.pts[1].dy, 10);
  assert.ok(r.warp.pts[0].pinned);
  // Original warp is not mutated by bindToBones.
  near(g.pts[1].dx, 0);
  // Strength blends from the current offset instead of snapping.
  let r2 = W.bindToBones(g, {}, {}, { W: 200, H: 100, deformFn: deform, strength: 0.5 });
  near(r2.warp.pts[1].dx, 10); near(r2.warp.pts[1].dy, 5);
  assert.strictEqual(r2.moved, 8);
  // Repeated full-strength binds accumulate.
  const r3 = W.bindToBones(r.warp, {}, {}, { W: 200, H: 100, deformFn: deform });
  near(r3.warp.pts[1].dx, 40); near(r3.warp.pts[1].dy, 20);
  // Zero strength leaves offsets unchanged.
  const z = W.bindToBones(g, {}, {}, { W: 200, H: 100, deformFn: deform, strength: 0 });
  near(z.warp.pts[1].dx, 0); assert.strictEqual(z.moved, 0);
});

test('bindToBones reports missing deform, pose delta, or grid', () => {
  const g = W.createGrid(1, 1, 100, 100);
  const saved = globalThis.__boneEnvelopeDeform;
  delete globalThis.__boneEnvelopeDeform;
  let r = W.bindToBones(g, {}, {});
  assert.strictEqual(r.ok, false);
  assert.ok(/unavailable/i.test(r.error));
  r = W.bindToBones(g, null, null, { deformFn: (pts) => pts });
  assert.strictEqual(r.ok, false);
  assert.ok(/delta/i.test(r.error));
  r = W.bindToBones({ tl: [0, 0], tr: [1, 0], bl: [0, 1], br: [1, 1] }, {}, {}, { deformFn: (pts) => pts });
  assert.strictEqual(r.ok, false);
  assert.ok(/grid/i.test(r.error));
  if (saved !== undefined) globalThis.__boneEnvelopeDeform = saved;
});

console.log('WARP MESH TESTS: ' + passed + '/' + passed + ' passed');
