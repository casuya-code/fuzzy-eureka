const assert = require('assert');
const QA = require('../js/app/44-pose-capture-qa.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}

function basePose() {
  return {
    stroke: '#16202b', width: 6, head: 'solid', scale: 1, stretch: 1, pins: null,
    pole: { lEl: 1, rEl: 1, lKn: 1, rKn: 1 },
    j: {
      head: { x: 480, y: 119.34 },
      neck: { x: 480, y: 167.94 },
      spineCtrl: { x: 480, y: 216.54 },
      hip: { x: 480, y: 260.28 },
      lSh: { x: 445.98, y: 167.94 }, rSh: { x: 514.02, y: 167.94 },
      lEl: { x: 407.10, y: 226.26 }, rEl: { x: 552.90, y: 226.26 },
      lHa: { x: 387.66, y: 274.86 }, rHa: { x: 572.34, y: 274.86 },
      lKn: { x: 455.70, y: 333.18 }, rKn: { x: 504.30, y: 333.18 },
      lFo: { x: 445.98, y: 401.22 }, rFo: { x: 514.02, y: 401.22 }
    },
    prop: null
  };
}

function fullLandmarks() {
  const lms = [];
  for (let i = 0; i < 33; i++) lms[i] = { x: 0.5, y: 0.5, visibility: 0.9 };
  const set = (i, x, y, v) => { lms[i] = { x, y, visibility: v == null ? 0.9 : v }; };
  set(0, 0.40, 0.30);          // nose (slightly off-center for mirror checks)
  set(7, 0.47, 0.32); set(8, 0.52, 0.32);
  set(11, 0.42, 0.42); set(12, 0.58, 0.42);
  set(13, 0.35, 0.50); set(14, 0.65, 0.50);
  set(15, 0.30, 0.58); set(16, 0.70, 0.58);
  set(23, 0.44, 0.62); set(24, 0.56, 0.62);
  set(25, 0.45, 0.78); set(26, 0.55, 0.78);
  set(27, 0.44, 0.94); set(28, 0.56, 0.94);
  set(29, 0.43, 0.96); set(30, 0.57, 0.96);
  set(31, 0.46, 0.96); set(32, 0.54, 0.96);
  return lms;
}

test('module constants and API exported', () => {
  assert.strictEqual(QA.VERSION, 1);
  assert.strictEqual(QA.MAX_SECONDS, 20);
  assert.strictEqual(QA.MIN_SECONDS, 1);
  assert.strictEqual(QA.MAX_SAMPLES, 300);
  assert.ok(QA.FRAME_PRESETS.full && QA.FRAME_PRESETS.upper && QA.FRAME_PRESETS.head && QA.FRAME_PRESETS.recenter);
  assert.ok(Array.isArray(QA.REAL_DEVICE_QA) && QA.REAL_DEVICE_QA.length >= 10);
  for (const fn of ['mapLandmarksToPose', 'fitPoseToStage', 'buildSamplePlan', 'assetSources', 'qaChecklist', 'clampSeekTime', 'progressPercent', 'buildHistoryLabel']) {
    assert.strictEqual(typeof QA[fn], 'function', fn);
  }
});

test('full-body landmarks map all joints with high confidence', () => {
  const res = QA.mapLandmarksToPose(fullLandmarks(), basePose(), { conf: 0.45, smooth: 0, mirror: false, W: 960, H: 540 });
  assert.ok(res && res.pose, 'pose expected');
  assert.strictEqual(res.metrics.confidence, 1);
  assert.strictEqual(res.metrics.good, 14);
  assert.strictEqual(res.metrics.missing.length, 0);
  assert.strictEqual(res.metrics.warnings.length, 0);
  assert.ok(Math.abs(res.pose.j.hip.x - 480) < 25, 'hip near stage center');
  assert.ok(Math.abs(res.pose.j.hip.y - 260.28) < 10, 'hip near base hip');
});

test('mirror flips landmark x before mapping', () => {
  const normal = QA.mapLandmarksToPose(fullLandmarks(), basePose(), { conf: 0.45, smooth: 0, mirror: false }).pose;
  const mirror = QA.mapLandmarksToPose(fullLandmarks(), basePose(), { conf: 0.45, smooth: 0, mirror: true });
  assert.ok(mirror.pose);
  assert.strictEqual(mirror.metrics.mirror, true);
  assert.ok(mirror.pose.j.head.x > normal.j.head.x, 'off-center nose mirrors to other side');
  assert.ok(mirror.pose.j.lSh.x > normal.j.lSh.x, 'left shoulder mirrors');
});

test('occluded wrist holds previous pose joint and reports warning', () => {
  const first = QA.mapLandmarksToPose(fullLandmarks(), basePose(), { conf: 0.45, smooth: 0, mirror: false });
  const lms = fullLandmarks();
  lms[15].visibility = 0.05;
  lms[13].visibility = 0.05;
  const second = QA.mapLandmarksToPose(lms, basePose(), { conf: 0.45, smooth: 0, mirror: false, prev: first.pose });
  assert.ok(second.pose, 'holds pose despite occluded arm');
  assert.ok(second.metrics.missing.includes('lHa'));
  assert.ok(second.metrics.held >= 1);
  assert.ok(second.metrics.warnings.length > 0);
  assert.ok(Math.abs(second.pose.j.lHa.x - first.pose.j.lHa.x) < 0.001, 'lHa held from previous');
  assert.ok(Math.abs(second.pose.j.lHa.y - first.pose.j.lHa.y) < 0.001, 'lHa y held from previous');
});

test('ankle occlusion falls back to heel/foot landmarks', () => {
  const lms = fullLandmarks();
  lms[27].visibility = 0.02;
  lms[29].visibility = 0.95; lms[31].visibility = 0.95;
  const res = QA.mapLandmarksToPose(lms, basePose(), { conf: 0.45, smooth: 0, mirror: false });
  assert.ok(res.pose, 'pose still mapped');
  assert.ok(!res.metrics.missing.includes('lFo'), 'left foot mapped via heel/foot fallback');
  assert.ok(res.pose.j.lFo && Number.isFinite(res.pose.j.lFo.x));
});

test('missing torso core returns null with warning', () => {
  const lms = fullLandmarks();
  for (const i of [11, 12, 23, 24]) lms[i].visibility = 0.01;
  const res = QA.mapLandmarksToPose(lms, basePose(), { conf: 0.45, smooth: 0 });
  assert.strictEqual(res.pose, null);
  assert.strictEqual(res.metrics.coreOk, false);
  assert.ok(res.metrics.warnings[0].includes('Torso'));
});

test('collapsed pose detection rejects tiny/degenerate poses', () => {
  const collapsed = basePose();
  for (const k in collapsed.j) collapsed.j[k] = { x: 480, y: 270 };
  assert.strictEqual(QA.poseCollapsed(collapsed), true);
  const good = basePose();
  assert.strictEqual(QA.poseCollapsed(good), false);
  const lms = fullLandmarks();
  for (let i = 0; i < 33; i++) { lms[i].x = 0.5 + (i % 3) * 0.0002; lms[i].y = 0.5 + (i % 2) * 0.0002; }
  const res = QA.mapLandmarksToPose(lms, basePose(), { conf: 0.1, smooth: 0 });
  assert.strictEqual(res.pose, null);
});

test('framing full-body preset fits height and centers on stage', () => {
  const src = basePose();
  const p = QA.fitPoseToStage(src, { W: 960, H: 540, preset: 'full', anchor: 'center', scale: 1 });
  const b = QA.poseBounds(p);
  assert.ok(Math.abs(b.height - 540 * 0.62) < 2, 'height ~62% stage: ' + b.height);
  assert.ok(Math.abs(b.cx - 480) < 2, 'centered x');
  assert.ok(Math.abs(b.cy - 540 * 0.52) < 2, 'centered y');
  assert.strictEqual(p._frame.preset, 'full');
  assert.strictEqual(src.j.head.y, 119.34, 'source pose untouched');
});

test('framing presets upper/head/recenter and anchors/scale/offset', () => {
  const upper = QA.fitPoseToStage(basePose(), { W: 960, H: 540, preset: 'upper' });
  const ub = QA.poseBounds(upper, { keys: QA.FRAME_PRESETS.upper.keys });
  assert.ok(Math.abs(ub.height - 540 * 0.55) < 2, 'upper body height ~55%');
  const head = QA.fitPoseToStage(basePose(), { W: 960, H: 540, preset: 'head' });
  let keys = QA.FRAME_PRESETS.head.keys;
  let minY = Infinity, maxY = -Infinity;
  for (const k of keys) { minY = Math.min(minY, head.j[k].y); maxY = Math.max(maxY, head.j[k].y); }
  assert.ok(Math.abs((maxY - minY) - 540 * 0.24) < 2, 'head preset height ~24%');
  const recenter = QA.fitPoseToStage(basePose(), { W: 960, H: 540, preset: 'recenter', anchor: 'center' });
  const rb = QA.poseBounds(recenter);
  assert.ok(Math.abs(rb.cy - 540 * 0.52) < 2, 'recenter keeps size, centers y');
  const bottom = QA.fitPoseToStage(basePose(), { W: 960, H: 540, preset: 'full', anchor: 'bottom' });
  const bb = QA.poseBounds(bottom);
  assert.ok(Math.abs(bb.maxY - 540 * 0.92) < 2, 'bottom anchor aligns bottom');
  const left = QA.fitPoseToStage(basePose(), { W: 960, H: 540, preset: 'full', anchor: 'left' });
  const lb = QA.poseBounds(left);
  assert.ok(Math.abs(lb.minX - 960 * 0.08) < 2, 'left anchor aligns left');
  const scaled = QA.fitPoseToStage(basePose(), { W: 960, H: 540, preset: 'full', scale: 1.2, offsetX: 10, offsetY: -8 });
  const sb = QA.poseBounds(scaled);
  assert.ok(Math.abs(sb.height - 540 * 0.62 * 1.2) < 3, 'scale multiplier applied');
  assert.ok(Math.abs(sb.cx - 490) < 2, 'offsetX applied');
  assert.ok(Math.abs(sb.cy - (540 * 0.52 - 8)) < 2, 'offsetY applied');
});

test('deterministic video sample plan honors range/fps/frame-step', () => {
  const p = QA.buildSamplePlan({ sourceKind: 'video', fps: 10, maxSec: 10, startTime: 1, endTime: 4, duration: 12, frameStep: 1 });
  assert.strictEqual(p.sampleCount, 30);
  assert.strictEqual(p.times.length, 30);
  assert.strictEqual(p.times[0], 1);
  assert.strictEqual(p.times[29], 3.9);
  assert.strictEqual(p.effectiveFps, 10);
  const p2 = QA.buildSamplePlan({ sourceKind: 'video', fps: 10, maxSec: 10, startTime: 1, endTime: 4, duration: 12, frameStep: 2 });
  assert.strictEqual(p2.step, 2);
  assert.strictEqual(p2.effectiveFps, 5);
  assert.strictEqual(p2.sampleCount, 15);
  assert.strictEqual(p2.times[0], 1);
  assert.strictEqual(p2.times[14], 3.8);
  assert.deepStrictEqual(p2.times, QA.buildSamplePlan({ sourceKind: 'video', fps: 10, maxSec: 10, startTime: 1, endTime: 4, duration: 12, frameStep: 2 }).times);
});

test('video plan guards max duration, guardrail sample cap and invalid ranges', () => {
  const clamped = QA.buildSamplePlan({ sourceKind: 'video', fps: 10, maxSec: 25, startTime: 0, duration: 60 });
  assert.strictEqual(clamped.maxSec, 20);
  assert.ok(clamped.warnings.some(w => w.includes('Max duration')));
  assert.strictEqual(clamped.sampleCount, 200);
  const capped = QA.buildSamplePlan({ sourceKind: 'camera', fps: 30, maxSec: 20 });
  assert.strictEqual(capped.sampleCount, 300);
  assert.ok(capped.warnings.some(w => w.includes('guardrail')));
  const rangeLimited = QA.buildSamplePlan({ sourceKind: 'video', fps: 10, maxSec: 5, startTime: 0, endTime: 12, duration: 12 });
  assert.strictEqual(rangeLimited.endTime, 5);
  assert.ok(rangeLimited.warnings.some(w => w.includes('limited')));
  const weird = QA.buildSamplePlan({ sourceKind: 'video', fps: 100, maxSec: 50, startTime: 99, endTime: 1, duration: 4, frameStep: 0 });
  assert.strictEqual(weird.fps, 30);
  assert.strictEqual(weird.maxSec, 20);
  assert.strictEqual(weird.step, 1);
  assert.ok(weird.warnings.length >= 4);
  const image = QA.buildSamplePlan({ sourceKind: 'image', fps: 10, maxSec: 10 });
  assert.strictEqual(image.sampleCount, 1);
  assert.strictEqual(image.frameCount, 1);
});

test('MediaPipe asset plans support auto/local-only/cdn modes', () => {
  const auto = QA.assetSources('auto');
  assert.strictEqual(auto.length, 2);
  assert.strictEqual(auto[0].id, 'cdn');
  assert.strictEqual(auto[1].id, 'local');
  assert.ok(auto[1].files.includes('./js/vendor/mediapipe/pose_landmarker_lite.task'));
  const local = QA.assetSources('local');
  assert.strictEqual(local.length, 1);
  assert.strictEqual(local[0].id, 'local');
  assert.strictEqual(local[0].wasmBase, './js/vendor/mediapipe/wasm');
  const cdn = QA.assetSources('cdn');
  assert.strictEqual(cdn.length, 1);
  assert.strictEqual(cdn[0].id, 'cdn');
  assert.ok(QA.assetModeLabel('local').toLowerCase().includes('local'));
});

test('runtime QA checklist reports pass/warn/skip items', () => {
  const good = QA.qaChecklist({
    aiRequested: true, landmarkerLoaded: true, localAvailable: true,
    isFileProtocol: false, protocol: 'https:', cameraSecure: true,
    sourceKind: 'video', sourceReady: true, hasPose: true, confidence: 0.9,
    warnings: [], planWarnings: [], planSummary: 'ok'
  });
  assert.strictEqual(good.ok, true);
  assert.strictEqual(good.warned, 0);
  assert.ok(good.passed >= 7);
  const bad = QA.qaChecklist({
    aiRequested: false, landmarkerLoaded: true, localAvailable: false,
    isFileProtocol: true, protocol: 'file:', cameraSecure: false,
    sourceKind: 'video', sourceReady: false, hasPose: true, confidence: 0.4,
    warnings: ['low confidence'], planWarnings: ['limit hit']
  });
  assert.strictEqual(bad.ok, false);
  assert.ok(bad.warned >= 6, 'warnings: ' + bad.warned);
  const ids = bad.items.map(i => i.id);
  for (const id of ['lazy', 'offline-assets', 'protocol', 'camera-secure', 'source', 'confidence', 'plan']) {
    assert.ok(ids.includes(id), 'missing check ' + id);
  }
  assert.strictEqual(bad.items.find(i => i.id === 'lazy').status, 'warn');
  assert.strictEqual(bad.items.find(i => i.id === 'offline-assets').status, 'warn');
  const skipped = QA.qaChecklist({});
  assert.ok(skipped.skipped >= 3);
});

test('seek clamp, progress percent and undo history label helpers', () => {
  assert.strictEqual(QA.clampSeekTime(5, 10), 5);
  assert.strictEqual(QA.clampSeekTime(-2, 10), 0);
  assert.strictEqual(QA.clampSeekTime(99, 10), 10);
  assert.strictEqual(QA.clampSeekTime(5, 0), 0);
  assert.strictEqual(QA.progressPercent(5, 10), 50);
  assert.strictEqual(QA.progressPercent(20, 10), 100);
  assert.strictEqual(QA.progressPercent(0, 0), 0);
  assert.strictEqual(QA.buildHistoryLabel(1, { fps: 10, source: 'camera' }), 'AI pose capture (1 key, 10 fps, camera)');
  assert.strictEqual(QA.buildHistoryLabel(12, { fps: 12, source: 'video' }), 'AI pose capture (12 keys, 12 fps, video)');
});

console.log('\nALL POSE CAPTURE QA TESTS PASSED (' + passed + '/' + passed + ')');
