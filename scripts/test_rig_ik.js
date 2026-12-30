const assert = require('assert');
const IK = require('../js/app/50-rig-ik.js');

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
      a: { x: 140, y: 100 },
      b: { x: 180, y: 100 },
      c: { x: 220, y: 100 }
    },
    bones: {
      a: { parent: 'hip', minRot: -180, maxRot: 180, radius: 60 },
      b: { parent: 'a', minRot: -180, maxRot: 180, radius: 40 },
      c: { parent: 'b', minRot: -180, maxRot: 180, radius: 30 }
    },
    poleTargets: {}
  };
}
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function localDeg(pose, pivot, gp, child) {
  const p = pose.j[pivot], g = pose.j[gp], c = pose.j[child];
  const ref = Math.atan2(p.y - g.y, p.x - g.x);
  const ang = Math.atan2(c.y - p.y, c.x - p.x);
  let d = ang - ref; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  return d * 180 / Math.PI;
}

test('chainFor follows parents and respects ikRoot', () => {
  const pose = basePose();
  assert.deepStrictEqual(IK.chainFor(pose, 'c'), ['c', 'b', 'a', 'hip']);
  IK.setConstraint(pose, 'c', { root: 'a' });
  assert.deepStrictEqual(IK.chainFor(pose, 'c'), ['c', 'b', 'a']);
});

test('analytic two-bone solver reaches target and preserves bone lengths', () => {
  const pose = basePose();
  const r = IK.solve(pose, 'b', { x: 150, y: 140 });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.solver, 'analytic');
  assert.ok(r.error < 1e-4, 'error ' + r.error);
  assert.ok(Math.abs(dist(pose.j.hip, pose.j.a) - 40) < 1e-6);
  assert.ok(Math.abs(dist(pose.j.a, pose.j.b) - 40) < 1e-6);
  assert.ok(Math.abs(pose.j.b.x - 150) < 1e-6 && Math.abs(pose.j.b.y - 140) < 1e-6);
});

test('analytic solver clamps unreachable targets while preserving lengths', () => {
  const pose = basePose();
  const r = IK.solve(pose, 'b', { x: 100, y: 500 });
  assert.strictEqual(r.solver, 'analytic');
  assert.ok(r.error > 100, 'error ' + r.error);
  assert.ok(Math.abs(dist(pose.j.hip, pose.j.a) - 40) < 1e-6);
  assert.ok(Math.abs(dist(pose.j.a, pose.j.b) - 40) < 1e-6);
  assert.ok(Math.abs(dist(pose.j.hip, pose.j.b) - 79.999) < 1e-2);
});

test('pole target selects bend side; poleWeight 0 keeps current side; poleAngle offsets pole', () => {
  const up = basePose(); up.poleTargets = { b: { x: 100, y: 20 } };
  IK.solve(up, 'b', { x: 160, y: 100 });
  assert.ok(up.j.a.y < 95, 'pole above should bend up, got y=' + up.j.a.y);

  const down = basePose(); down.poleTargets = { b: { x: 100, y: 200 } };
  IK.solve(down, 'b', { x: 160, y: 100 });
  assert.ok(down.j.a.y > 105, 'pole below should bend down, got y=' + down.j.a.y);

  const w0 = basePose(); w0.poleTargets = { b: { x: 100, y: 20 } };
  IK.setConstraint(w0, 'b', { poleWeight: 0 });
  IK.solve(w0, 'b', { x: 160, y: 100 });
  assert.ok(w0.j.a.y > 100, 'zero pole weight should preserve straight-down bend, got y=' + w0.j.a.y);

  const ang = basePose(); ang.poleTargets = { b: { x: 100, y: 20 } };
  IK.setConstraint(ang, 'b', { poleAngle: 180 });
  IK.solve(ang, 'b', { x: 160, y: 100 });
  assert.ok(ang.j.a.y > 100, '180deg pole angle should flip bend down, got y=' + ang.j.a.y);
});

test('stiffness damps movement, stiffness 1 freezes pose, 0.5 moves partway', () => {
  const p0 = basePose();
  const startB = { x: p0.j.b.x, y: p0.j.b.y };
  IK.setConstraint(p0, 'b', { stiffness: 1 });
  const r1 = IK.solve(p0, 'b', { x: 150, y: 140 });
  assert.ok(r1.ok && dist(p0.j.b, startB) < 1e-9);

  const p5 = basePose();
  IK.setConstraint(p5, 'b', { stiffness: 0.5 });
  IK.solve(p5, 'b', { x: 150, y: 140 });
  const movedHalf = dist(p5.j.b, startB);
  const pFull = basePose();
  IK.solve(pFull, 'b', { x: 150, y: 140 });
  const movedFull = dist(pFull.j.b, startB);
  assert.ok(movedHalf > 1 && movedHalf < movedFull * 0.75, 'half=' + movedHalf + ' full=' + movedFull);
  assert.ok(Math.abs(dist(p5.j.hip, p5.j.a) - 40) < 1e-6);
});

test('ikRoot bounds the solved chain and leaves joints above the root fixed', () => {
  const pose = basePose();
  const rootB = { x: pose.j.b.x, y: pose.j.b.y };
  const upperA = { x: pose.j.a.x, y: pose.j.a.y };
  IK.setConstraint(pose, 'c', { root: 'b' });
  const r = IK.solve(pose, 'c', { x: 180, y: 140 });
  assert.ok(r.ok);
  assert.deepStrictEqual(r.chain, ['c', 'b']);
  assert.deepStrictEqual(pose.j.b, rootB);
  assert.deepStrictEqual(pose.j.a, upperA);
  assert.ok(dist(pose.j.c, { x: 180, y: 140 }) < 0.6, 'c dist=' + dist(pose.j.c, { x: 180, y: 140 }));
  assert.ok(Math.abs(dist(pose.j.b, pose.j.c) - 40) < 1);
});

test('locked joint skips its pivot (prevents bending at that joint)', () => {
  const free = basePose();
  IK.solve(free, 'b', { x: 150, y: 140 });
  assert.ok(Math.abs(localDeg(free, 'a', 'hip', 'b')) > 10, 'free solve should bend');

  const locked = basePose();
  IK.setConstraint(locked, 'b', { locked: true });
  // Lock the middle pivot joint a directly on metadata as well.
  locked.bones.a.ikLocked = true;
  const r = IK.solve(locked, 'b', { x: 150, y: 140 });
  assert.strictEqual(r.solver, 'ccd');
  assert.ok(Math.abs(localDeg(locked, 'a', 'hip', 'b')) < 0.5, 'locked mid pivot should keep straight chain, deg=' + localDeg(locked, 'a', 'hip', 'b'));
  assert.ok(Math.abs(dist(locked.j.hip, locked.j.a) - 40) < 1e-6);
});

test('limited two-bone chain falls back to CCD and enforces local rotation limit', () => {
  const pose = basePose();
  pose.bones.b.minRot = -10; pose.bones.b.maxRot = 10;
  const r = IK.solve(pose, 'b', { x: 150, y: 140 });
  assert.strictEqual(r.solver, 'ccd');
  const deg = localDeg(pose, 'a', 'hip', 'b');
  assert.ok(deg >= -10.5 && deg <= 10.5, 'local deg=' + deg);
});

test('setConstraint validates root, clamps ranges, and clearConstraint removes fields', () => {
  const pose = basePose();
  const bad = IK.setConstraint(pose, 'b', { root: 'c' });
  assert.strictEqual(bad.ok, false);
  assert.ok(/ancestor/i.test(bad.error));
  assert.strictEqual(IK.setConstraint(pose, 'b', { root: 'b' }).ok, false);
  assert.strictEqual(IK.setConstraint(pose, 'nope', {}).ok, false);

  const ok = IK.setConstraint(pose, 'b', { root: 'a', stiffness: 2, poleWeight: -1, poleAngle: 999, iterations: 100, tolerance: 0, solver: 'weird', enabled: false, locked: true });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.constraint.root, 'a');
  assert.strictEqual(ok.constraint.stiffness, 1);
  assert.strictEqual(ok.constraint.poleWeight, 0);
  assert.strictEqual(ok.constraint.poleAngle, 360);
  assert.strictEqual(ok.constraint.iterations, 40);
  assert.strictEqual(ok.constraint.tolerance, 0.01);
  assert.strictEqual(ok.constraint.solver, 'auto');
  assert.strictEqual(ok.constraint.enabled, false);
  assert.strictEqual(ok.constraint.locked, true);
  assert.deepStrictEqual(IK.getConstraint(pose, 'b'), ok.constraint);

  pose.poleTargets.b = { x: 1, y: 2 };
  IK.clearConstraint(pose, 'b', { clearPole: true });
  assert.strictEqual(pose.bones.b.ikEnabled, undefined);
  assert.strictEqual(pose.bones.b.ikRoot, undefined);
  assert.strictEqual(pose.bones.b.ikLocked, undefined);
  assert.strictEqual(pose.poleTargets.b, undefined);
  assert.strictEqual(IK.getConstraint(pose, 'b').enabled, true);
  assert.strictEqual(IK.getConstraint(pose, 'b').stiffness, 0);
});

test('validateConstraints reports missing/invalid roots, bad values and pole issues', () => {
  const pose = basePose();
  assert.strictEqual(IK.validateConstraints(pose).ok, true);
  pose.bones.b.ikRoot = 'ghost';
  pose.bones.c.ikRoot = 'c';
  pose.bones.a.ikStiffness = 5;
  pose.bones.a.ikIterations = 0;
  pose.bones.a.ikSolver = 'mystery';
  pose.poleTargets.b = { x: 'oops', y: 2 };
  pose.poleTargets.orphan = { x: 1, y: 2 };
  const v = IK.validateConstraints(pose);
  assert.strictEqual(v.ok, false);
  const types = v.issues.map(i => i.type);
  ['missing-root', 'invalid-root', 'bad-stiffness', 'bad-iterations', 'bad-solver', 'invalid-pole', 'orphan-pole'].forEach(t => assert.ok(types.includes(t), 'missing issue ' + t + ' in ' + types.join(',')));
});

test('hitPoleTarget returns the nearest pole within tolerance', () => {
  const pose = basePose();
  pose.poleTargets = { b: { x: 200, y: 100 }, c: { x: 240, y: 100 } };
  assert.strictEqual(IK.hitPoleTarget(pose, { x: 203, y: 101 }, 12), 'b');
  assert.strictEqual(IK.hitPoleTarget(pose, { x: 238, y: 102 }, 12), 'c');
  assert.strictEqual(IK.hitPoleTarget(pose, { x: 150, y: 150 }, 12), null);
});

test('solvePose respects respectEnabled and returns false for invalid input', () => {
  const pose = basePose();
  IK.setConstraint(pose, 'b', { enabled: false });
  const skipped = IK.solve(pose, 'b', { x: 150, y: 140 }, { respectEnabled: true });
  assert.strictEqual(skipped.ok, false);
  assert.strictEqual(skipped.skipped, true);
  const saved = { x: pose.j.b.x, y: pose.j.b.y };
  assert.strictEqual(IK.solvePose(pose, 'b', { x: 150, y: 140 }, { respectEnabled: true }), false);
  assert.deepStrictEqual(pose.j.b, saved);
  assert.strictEqual(IK.solve(pose, 'missing', { x: 0, y: 0 }).ok, false);
  assert.strictEqual(IK.solve(pose, 'b', { x: NaN, y: 0 }).ok, false);
});

console.log('RIG IK TESTS: ' + passed + '/' + passed + ' passed');
