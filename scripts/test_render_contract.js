// Unit tests for js/app/20-render-contract.js (Node, no browser).
const assert = require('assert');
const T = require('../js/app/15-timeline-engine.js');
globalThis.AvaTimeline = T;
const R = require('../js/app/20-render-contract.js');

// --- contract identity ---
assert.strictEqual(R.VERSION, 1);
assert.strictEqual(R.CONTRACT, 'ava-render/1');
assert.strictEqual(globalThis.AvaRender, R);

// --- time sampling matches the timeline engine, including holds ---
const frames = [{ h: 1 }, { h: 2 }, { h: 3 }];
for (let i = 0; i <= 60; i++) {
  const t = i * 0.01;
  const a = R.sampleAtTime(frames, t, 12, 0, 2);
  const b = T.frameAtTime(frames, t, 12, 0, 2);
  assert.strictEqual(a.index, b.index, 'index at t=' + t);
  assert.ok(Math.abs(a.tFloat - b.tFloat) < 1e-12, 'tFloat at t=' + t);
  assert.ok(Math.abs(a.time - b.time) < 1e-12, 'time at t=' + t);
  assert.ok(Math.abs(a.duration - b.duration) < 1e-12, 'duration at t=' + t);
  assert.strictEqual(a.atEnd, b.atEnd, 'atEnd at t=' + t);
  assert.strictEqual(a.contract, 'ava-render/1');
  assert.strictEqual(a.source, 'time');
}
// hold semantics: frame 1 has hold 2 -> spans 1/12..3/12
const holdMid = R.sampleAtTime(frames, 2 / 12, 12, 0, 2);
assert.strictEqual(holdMid.index, 1);
assert.ok(Math.abs(holdMid.tFloat - 1.5) < 1e-9, 'mid-hold tFloat=' + holdMid.tFloat);
assert.ok(Math.abs(holdMid.local - 1 / 12) < 1e-9);

// --- resolveSample normalizes every input form ---
let s = R.resolveSample(frames, { frame: 2 });
assert.strictEqual(s.index, 2); assert.strictEqual(s.tFloat, 2); assert.strictEqual(s.source, 'frame');
s = R.resolveSample(frames, { tFloat: 1.5 });
assert.strictEqual(s.index, 1); assert.strictEqual(s.tFloat, 1.5);
s = R.resolveSample(frames, 0.25);
assert.strictEqual(s.index, 0); assert.strictEqual(s.tFloat, 0.25);
s = R.resolveSample(frames, { tFloat: -5 });
assert.strictEqual(s.tFloat, 0); assert.strictEqual(s.index, 0);
s = R.resolveSample(frames, { tFloat: 99 });
assert.strictEqual(s.tFloat, 2); assert.strictEqual(s.index, 2);
s = R.resolveSample(frames, { timeSec: 0.25, fps: 12, start: 0, end: 2 });
const direct = R.sampleAtTime(frames, 0.25, 12, 0, 2);
assert.deepStrictEqual(s, direct);
s = R.resolveSample([], { frame: 3 });
assert.strictEqual(s.index, 0); assert.strictEqual(s.tFloat, 0); assert.strictEqual(s.count, 0);
// first sample and resolved frame agree at exact boundaries
assert.deepStrictEqual(
  (() => { const x = R.resolveSample(frames, { frame: 1 }); return [x.index, x.tFloat]; })(),
  (() => { const x = R.sampleAtTime(frames, 1 / 12, 12, 0, 2); return [x.index, x.tFloat]; })()
);

// --- camera sampling (float interpolation, ease, stepped, hold, explicit) ---
const camScene = { cameraTimeline: [{ f: 0, x: 0, y: 0, z: 1, a: 0 }, { f: 2, x: 100, y: 50, z: 2, a: 90 }] };
let c = R.cameraAt(camScene, 0);
assert.deepStrictEqual([c.x, c.y, c.z, c.a], [0, 0, 1, 0]);
c = R.cameraAt(camScene, 1);
assert.ok(Math.abs(c.x - 50) < 1e-9 && Math.abs(c.y - 25) < 1e-9 && Math.abs(c.z - 1.5) < 1e-9 && Math.abs(c.a - 45) < 1e-9);
c = R.cameraAt(camScene, 3);
assert.ok(Math.abs(c.x - 100) < 1e-9, 'camera holds last key');
c = R.cameraAt(camScene, 1.9, { stepped: true });
assert.ok(Math.abs(c.x - 0) < 1e-9, 'stepped holds previous key');
assert.strictEqual(R.cameraAt({}, 1), null);
assert.strictEqual(R.cameraAt(camScene, 1, { cam: { x: 7, y: 8, z: 1, a: 0 } }).x, 7);
const easedScene = { cameraTimeline: [{ f: 0, x: 0, y: 0, z: 1, a: 0, e: 1 }, { f: 1, x: 100, y: 0, z: 1, a: 0 }] };
c = R.cameraAt(easedScene, 0.25);
assert.ok(Math.abs(c.x - 100 * (0.25 * 0.25 * (3 - 2 * 0.25))) < 1e-6, 'smoothstep ease x=' + c.x);
// cam array fallback + deterministic repeat
const repeatA = R.cameraAt(camScene, 0.7);
const repeatB = R.cameraAt(camScene, 0.7);
assert.deepStrictEqual(repeatA, repeatB);
const camFallback = R.cameraAt({ cam: [{ f: 0, x: 10, y: 20, z: 1, a: 0 }, { f: 1, x: 30, y: 40, z: 1, a: 0 }] }, 0.5);
assert.strictEqual(camFallback.x, 20);
// cameraTimeline wins over legacy cam when both exist
assert.strictEqual(R.cameraAt({ cameraTimeline: camScene.cameraTimeline, cam: [{ f: 0, x: 999, y: 0, z: 1, a: 0 }] }, 0).x, 0);

// --- true 3D camera sampling + projection (queue 31 pass 3 / C19) ---
const cam3Scene = { cameraTimeline: [
  { f: 0, x: 0, y: 0, z: 1, a: 0, rx: 0, ry: 0, persp: 800 },
  { f: 2, x: 100, y: 50, z: 2, a: 90, rx: 30, ry: -20, persp: 400 }
] };
let c3 = R.cameraAt(cam3Scene, 1);
assert.ok(Math.abs(c3.rx - 15) < 1e-9 && Math.abs(c3.ry + 10) < 1e-9 && Math.abs(c3.persp - 600) < 1e-9, '3D camera props interpolate');
const c3legacy = R.cameraAt({ cameraTimeline: [{ f: 0, x: 0, y: 0, z: 1, a: 0 }] }, 0.5);
assert.strictEqual(c3legacy.rx, 0); assert.strictEqual(c3legacy.ry, 0); assert.strictEqual(c3legacy.persp, 800);
assert.strictEqual(R.cameraIs3D({ rx: 0, ry: 0 }), false);
assert.strictEqual(R.cameraIs3D({ rx: 12, ry: 0 }), true);
const pc = R.projectCameraPoint({ rx: 0, ry: 0, persp: 800 }, 480, 270, 960, 540);
assert.ok(Math.abs(pc.x - 480) < 1e-9 && Math.abs(pc.y - 270) < 1e-9, 'identity projection center');
const p3 = R.projectCameraPoint({ rx: 30, ry: 20, persp: 500 }, 960, 0, 960, 540);
assert.ok(Math.abs(p3.x - 960) > 1 || Math.abs(p3.y) > 1, '3D tilt moves plane corner');
const af = R.cameraPlaneAffine({ rx: 30, ry: 20, persp: 500 }, 960, 540);
assert.ok(Number.isFinite(af.a) && Number.isFinite(af.d) && Number.isFinite(af.e));
assert.deepStrictEqual(R.sortLayersByZ([{}, {}, {}, {}], [0, -10, 50, -10]), [2, 0, 1, 3], 'far first, stable ties');
assert.deepStrictEqual(R.sortLayersByZ([{}, {}], [5, 5]), [0, 1]);

// --- layer timeline sampling/matrix at the same tFloat ---
const tlScene = {
  layerTimeline: {
    '0': { keyframes: [{ f: 0, props: { x: 0, y: 0, rot: 0 } }, { f: 2, props: { x: 100, y: 20, rot: 1 } }] }
  }
};
const ls = R.layerSample(tlScene, 0, 0.5);
assert.ok(ls && Math.abs(ls.props.x - 25) < 1e-9 && Math.abs(ls.props.y - 5) < 1e-9, 'layer sample x=' + (ls && ls.props.x));
assert.deepStrictEqual(R.layerMatrix(tlScene, 0, 0.5), T.propsToMatrix(ls.props));
assert.strictEqual(R.layerSample({}, 0, 0.5), null);

// --- renderFrame / composeFrame route through one deterministic path ---
const calls = [];
const composed = [];
let upgraded = [];
const ctx = { canvas: { width: 100, height: 80 } };
globalThis.compose = (fr, cx, opts) => { composed.push({ fr, cx, opts }); };
globalThis.__upgradeDraw = (cx, tf) => { upgraded.push({ cx, tf }); };
globalThis.camDraw = (cx, fr, bgc, cam, caps, tFloat, flashes) => {
  calls.push({ cx, fr, bgc, cam, caps, tFloat, flashes });
  globalThis.compose(fr, cx, { tFloat, export: true, cam: cam || null });
  globalThis.__upgradeDraw(cx, tFloat);
};
const renderScene = { n: 'S', bg: '#123456', cameraTimeline: camScene.cameraTimeline, caps: [{ a: 0, b: 1, t: 'hi' }], flashes: [{ f: 1, c: '#fff' }] };
const renderFrames = [{ h: 1, tag: 0 }, { h: 1, tag: 1 }, { h: 1, tag: 2 }];
const r1 = R.renderFrame(ctx, renderScene, renderFrames, { frame: 1 }, { mode: 'test-frame' });
assert.strictEqual(r1.contract, 'ava-render/1');
assert.strictEqual(r1.tFloat, 1);
assert.strictEqual(r1.frameIndex, 1);
assert.strictEqual(r1.mode, 'test-frame');
assert.strictEqual(r1.scene, 'S');
assert.ok(r1.camera && Math.abs(r1.camera.x - 50) < 1e-9);
assert.strictEqual(calls.length, 1);
assert.strictEqual(calls[0].fr, renderFrames[1]);
assert.strictEqual(calls[0].bgc, '#123456');
assert.strictEqual(calls[0].tFloat, 1);
assert.strictEqual(calls[0].caps, renderScene.caps);
assert.strictEqual(calls[0].flashes, renderScene.flashes);
assert.strictEqual(composed.length, 1);
assert.strictEqual(composed[0].opts.export, true);
assert.strictEqual(upgraded[0].tf, 1);
assert.deepStrictEqual(globalThis.__lastRenderContract, r1);

// Same frame via time (exact frame boundary) -> identical draw call and result.
const timeAt1 = T.timeOfFrame(renderFrames, 1, 12, 0);
const r2 = R.renderFrame(ctx, renderScene, renderFrames, { timeSec: timeAt1, fps: 12, start: 0, end: 2 }, { mode: 'test-frame' });
assert.strictEqual(r2.tFloat, 1);
assert.strictEqual(r2.frameIndex, 1);
assert.deepStrictEqual(calls[1].cam, calls[0].cam);
assert.strictEqual(calls[1].fr, calls[0].fr);
assert.strictEqual(r2.mode, 'test-frame');

// Repeatability and options: alpha, explicit bg, camera off, time sampling at a float time.
const r3 = R.renderFrame(ctx, renderScene, renderFrames, { tFloat: 0.5 }, { alpha: true, camera: false, mode: 'alpha' });
assert.strictEqual(r3.tFloat, 0.5); assert.strictEqual(r3.frameIndex, 0); assert.strictEqual(r3.camera, null);
assert.strictEqual(calls[2].bgc, 'transparent');
assert.strictEqual(calls[2].cam, null);
const r4 = R.renderFrame(ctx, renderScene, renderFrames, { tFloat: 0.5 }, { bg: '#abcdef' });
assert.strictEqual(calls[3].bgc, '#abcdef');
assert.ok(Math.abs(calls[3].tFloat - 0.5) < 1e-9);
const r5 = R.renderFrame(ctx, renderScene, renderFrames, { tFloat: 0.5 }, { bg: '#abcdef' });
assert.deepStrictEqual(r5, r4);
assert.strictEqual(R.renderFrame(ctx, renderScene, [], 0), null);

// composeFrame (editor/thumbnail base path) passes tFloat + upgrade pass without camera layer.
composed.length = 0; upgraded = [];
const ct = R.composeFrame(ctx, renderFrames[0], 0.75, { compose: { thumb: true }, export: true });
assert.strictEqual(ct, 0.75);
assert.strictEqual(composed[0].opts.tFloat, 0.75);
assert.strictEqual(composed[0].opts.thumb, true);
assert.strictEqual(composed[0].opts.export, true);
assert.strictEqual(upgraded[0].tf, 0.75);

console.log('RENDER CONTRACT TESTS PASSED');
