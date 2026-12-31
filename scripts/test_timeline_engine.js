// Unit tests for js/app/15-timeline-engine.js (pure functions, Node).
const T = require('../js/app/15-timeline-engine.js');
const assert = require('assert');
const approx = (a, b, eps = 1e-6, msg) => {
  assert.ok(Math.abs(a - b) <= eps, (msg || 'approx') + ': ' + a + ' vs ' + b);
};

// --- evalEase ---
assert.strictEqual(T.evalEase(0, 1), 0);
assert.strictEqual(T.evalEase(1, 1), 1);
approx(T.evalEase(0.5, 1), 0.5);
approx(T.evalEase(0.5, 0), 0.5);
approx(T.evalEase(0.5, 2), 0.75);
assert.strictEqual(T.evalEase(0.5, 3), 0);
assert.strictEqual(T.evalEase(1, 3), 1);
approx(T.evalEase(0.5, 'linear'), 0.5);
approx(T.evalEase(0.5, 'easeInOut'), 0.5);
approx(T.evalEase(0.5, { p1x: 0, p1y: 0, p2x: 0.5, p2y: 1 }), 0.722, 0.002, 'cubic-bezier');

// --- Matrix round-trip ---
const cases = [
  { x: 0, y: 0 },
  { x: 10, y: -20 },
  { x: 5, y: 6, rot: 0.7, scaleX: 1.5, scaleY: 2 },
  { x: -3, y: 9, rot: -1.2, scaleX: 0.5, scaleY: 0.25, skewX: 0.35 },
  { rot: Math.PI / 2, scaleX: 2, scaleY: 2 },
];
for (const p of cases) {
  const m = T.propsToMatrix(p);
  const q = T.propsFromMatrix(m);
  approx(q.x, p.x || 0, 1e-6, 'x');
  approx(q.y, p.y || 0, 1e-6, 'y');
  if (p.scaleX !== 0) {
    approx(q.rot, p.rot || 0, 1e-6, 'rot');
    approx(q.scaleX, p.scaleX || 1, 1e-6, 'scaleX');
    approx(q.scaleY, p.scaleY || 1, 1e-6, 'scaleY');
    approx(q.skewX, p.skewX || 0, 1e-6, 'skewX');
  }
  const m2 = T.propsToMatrix(q);
  for (let i = 0; i < 6; i++) approx(m2[i], m[i], 1e-6, 'matrix[' + i + ']');
}

// --- sampleLayerTrack: implicit spans ---
const implicit = {
  keyframes: [
    { f: 0, props: { x: 0, y: 0, rot: 0, scaleX: 1, scaleY: 1 } },
    { f: 10, props: { x: 100, y: 50, rot: 1, scaleX: 2, scaleY: 1 } },
  ],
};
let s = T.sampleLayerTrack(implicit, 5);
assert.ok(s && !s.held);
approx(s.props.x, 50);
approx(s.props.y, 25);
approx(s.props.rot, 0.5);
approx(s.props.scaleX, 1.5);
assert.strictEqual(T.sampleLayerTrack(implicit, -1), null);
s = T.sampleLayerTrack(implicit, 12);
assert.ok(s && s.held);
approx(s.props.x, 100);

// ease on key
const eased = {
  keyframes: [
    { f: 0, props: { x: 0 }, ease: 2 },
    { f: 10, props: { x: 100 } },
  ],
};
s = T.sampleLayerTrack(eased, 5);
approx(s.props.x, 75, 1e-6, 'key ease');

// --- sampleLayerTrack: explicit spans ---
const spanned = {
  keyframes: [
    { f: 0, props: { x: 0, y: 0 } },
    { f: 10, props: { x: 100, y: 0 } },
    { f: 20, props: { x: 200, y: 0 } },
  ],
  spans: [{ from: 0, to: 10, kind: 'motion', ease: 1 }],
};
s = T.sampleLayerTrack(spanned, 5);
approx(s.props.x, 50);
assert.strictEqual(s.prop, undefined);
assert.strictEqual(s.span, 0);
// outside spans: hold previous keyframe
s = T.sampleLayerTrack(spanned, 15);
assert.ok(s && s.held);
approx(s.props.x, 100, 1e-6, 'hold outside span');
// before first key -> base transform applies
assert.strictEqual(T.sampleLayerTrack({ keyframes: [{ f: 4, props: { x: 9 } }] }, 1), null);

// empty spans -> hold only
const holdOnly = {
  keyframes: [
    { f: 0, props: { x: 0 } },
    { f: 10, props: { x: 100 } },
  ],
  spans: [],
};
s = T.sampleLayerTrack(holdOnly, 5);
assert.ok(s && s.held);
approx(s.props.x, 0, 1e-6, 'hold only');

// custom cubic-bezier span
const bez = {
  keyframes: [
    { f: 0, props: { x: 0 } },
    { f: 10, props: { x: 100 } },
  ],
  spans: [{ from: 0, to: 10, kind: 'motion', ease: { p1x: 0, p1y: 0.5, p2x: 1, p2y: 1 } }],
};
s = T.sampleLayerTrack(bez, 5);
assert.ok(s.props.x > 50);

// --- sampleCameraKeys ---
const camKeys = [
  { f: 0, x: 0, y: 0, z: 1, a: 0 },
  { f: 10, x: 100, y: 50, z: 2, a: 90, e: 1 },
];
let c = T.sampleCameraKeys(camKeys, 5);
approx(c.x, 50);
approx(c.y, 25);
approx(c.z, 1.5);
approx(c.a, 45);
c = T.sampleCameraKeys(camKeys, -5);
approx(c.x, 0);
c = T.sampleCameraKeys(camKeys, 30);
approx(c.x, 100);
assert.strictEqual(T.sampleCameraKeys([], 0), null);

// defaultEase fallback when key has no `e`
const camNoEase = [{ f: 0, x: 0, y: 0, z: 1 }, { f: 10, x: 100, y: 0, z: 1 }];
c = T.sampleCameraKeys(camNoEase, 5, 2);
approx(c.x, 75, 1e-6, 'default ease out');

// tint passthrough + interpolation
const camTint = [
  { f: 0, x: 0, y: 0, z: 1, a: 0, tint: '#000000' },
  { f: 10, x: 0, y: 0, z: 1, a: 0, tint: '#ffffff' },
];
c = T.sampleCameraKeys(camTint, 5);
assert.strictEqual(c.tint, '#808080');

// --- sampleScene ---
const scene = {
  layerTimeline: {
    1: { keyframes: [{ f: 0, props: { x: 0 } }, { f: 10, props: { x: 80 } }] },
  },
  cameraTimeline: camKeys,
  cam: [],
};
const sampled = T.sampleScene(scene, 5);
approx(sampled.layerProps[1].x, 40);
approx(sampled.camera.x, 50);
const empty = T.sampleScene({ layerTimeline: {} }, 5);
assert.deepStrictEqual(empty.layerProps, {});
assert.strictEqual(empty.camera, null);

// --- sampleLayer by numeric or string id ---
approx(T.sampleLayer(scene.layerTimeline, 1, 5).props.x, 40);
approx(T.sampleLayer(scene.layerTimeline, '1', 5).props.x, 40);

// --- frameFloatAtExposure ---
const framesWithHolds = [{ h: 2 }, { h: 1 }, { h: 3 }];
assert.deepStrictEqual(T.frameFloatAtExposure(framesWithHolds, 0), { i: 0, frac: 0, tFloat: 0 });
let f = T.frameFloatAtExposure(framesWithHolds, 1);
assert.strictEqual(f.i, 0);
approx(f.frac, 0.5);
approx(f.tFloat, 0.5);
f = T.frameFloatAtExposure(framesWithHolds, 2);
assert.strictEqual(f.i, 1);
f = T.frameFloatAtExposure(framesWithHolds, 4);
assert.strictEqual(f.i, 2);
approx(f.frac, 1 / 3);

// --- CRUD helpers ---
const sc2 = T.normalizeScene({});
assert.deepStrictEqual(sc2.layerTimeline, {});
assert.deepStrictEqual(sc2.cameraTimeline, []);
T.setLayerKey(sc2, 1, 10, { x: 10 });
T.setLayerKey(sc2, 1, 0, { x: 0 });
T.setLayerKey(sc2, 1, 10, { x: 20 });
assert.strictEqual(sc2.layerTimeline[1].keyframes.length, 2);
assert.strictEqual(sc2.layerTimeline[1].keyframes[1].props.x, 20);
T.setLayerSpan(sc2, 1, 0, 10, 'motion', 2);
assert.strictEqual(sc2.layerTimeline[1].spans.length, 1);
assert.strictEqual(sc2.layerTimeline[1].spans[0].ease, 2);
assert.strictEqual(T.removeLayerKey(sc2, 1, 10), true);
assert.strictEqual(T.removeLayerKey(sc2, 1, 10), false);

// normalizeScene migrates legacy cam
const legacy = { cam: [{ f: 0, x: 1, y: 2, z: 1 }] };
T.normalizeScene(legacy);
assert.strictEqual(legacy.cameraTimeline, legacy.cam);

// JSON round-trip of timeline data
const rt = JSON.parse(JSON.stringify(scene));
approx(T.sampleScene(rt, 5).layerProps[1].x, 40);

// --- Phase 2 helpers ---
assert.strictEqual(T.hasTransformProps({}), false);
assert.strictEqual(T.hasTransformProps({ opacity: 0.5 }), false);
assert.strictEqual(T.hasTransformProps({ x: 0 }), true);
assert.strictEqual(T.hasTransformProps(null), false);

const mKey = T.propsToMatrix({ x: 12, y: -4, rot: 0.3, scaleX: 1.2, scaleY: 0.8, skewX: 0.1 });
const tlKeyScene = { layerTimeline: {}, cameraTimeline: [] };
const made = T.setLayerTransformKey(tlKeyScene, 2, 3, mKey, 2);
assert.ok(made && made.f === 3 && made.ease === 2);
for (const k of ['x', 'y', 'rot', 'scaleX', 'scaleY', 'skewX', 'skewY']) {
  assert.ok(k in made.props, 'full transform key has ' + k);
}
const mKeyRound = T.propsToMatrix(made.props);
for (let i = 0; i < 6; i++) approx(mKeyRound[i], mKey[i], 1e-6, 'key matrix[' + i + ']');

// layerMatrixAt: timeline wins over fallback once a key exists; falls back otherwise
const fallback = [2, 0, 0, 2, 5, 5];
approx(T.layerMatrixAt(tlKeyScene, 2, 3, fallback)[4], 12, 1e-6, 'timeline wins');
assert.strictEqual(T.layerMatrixAt(tlKeyScene, 2, 0, fallback), fallback);
assert.strictEqual(T.layerMatrixAt({ layerTimeline: {} }, 2, 3, fallback), fallback);

// snapshot/restore are deep copies
const snapScene = { layerTimeline: { 1: { keyframes: [{ f: 0, props: { x: 1 } }] } }, cameraTimeline: [{ f: 0, x: 1, y: 2, z: 1 }], cam: [] };
const snap = T.snapshotTimelines(snapScene);
snapScene.layerTimeline[1].keyframes[0].props.x = 99;
snapScene.cameraTimeline[0].x = 77;
T.restoreTimelines(snapScene, snap);
assert.strictEqual(snapScene.layerTimeline[1].keyframes[0].props.x, 1);
assert.strictEqual(snapScene.cameraTimeline[0].x, 1);
assert.strictEqual(snapScene.cam, snapScene.cameraTimeline);

// implicit interpolation after keying frame 0 holds across frames; only explicit spans interpolate
const holdAfter = { layerTimeline: { 1: { keyframes: [{ f: 0, props: made.props }] } } };
approx(T.layerMatrixAt(holdAfter, 1, 10, fallback)[4], 12, 1e-6, 'single key holds');
assert.strictEqual(T.layerMatrixAt({ layerTimeline: {} }, 1, 10, fallback), fallback, 'no track -> legacy fallback');

// --- Phase 3 track/span helpers ---
const uiScene = { layerTimeline: {}, cameraTimeline: [] };
const uiFallback = [1, 0, 0, 1, 7, 9];
assert.strictEqual(T.layerKeyAt(uiScene, 2, 0), null);
assert.strictEqual(T.getLayerTrack(uiScene, 2), null);
const ensured = T.ensureLayerTransformKey(uiScene, 2, 0, uiFallback, 'linear');
assert.ok(ensured && ensured.f === 0);
approx(ensured.props.x, 7);
assert.strictEqual(T.layerKeyAt(uiScene, 2, 0), ensured);
assert.strictEqual(T.ensureLayerTransformKey(uiScene, 2, 0, [1, 0, 0, 1, 99, 99], 'easeout'), ensured, 'existing full key preserved');
assert.strictEqual(T.getLayerTrack(uiScene, 2), uiScene.layerTimeline[2]);

// transform key updates preserve opacity already stored on a key
T.setLayerKey(uiScene, 2, 0, { opacity: 0.4 }, 'linear');
const upgraded = T.setLayerTransformKey(uiScene, 2, 0, [1, 0, 0, 1, 21, 22], 'easeout');
approx(upgraded.props.x, 21);
approx(upgraded.props.opacity, 0.4);
assert.strictEqual(upgraded.ease, 'easeout');
// ensureLayerTransformKey upgrades opacity-only key in place
const opScene = { layerTimeline: { 3: { keyframes: [{ f: 1, props: { opacity: 0.5 }, ease: 2 }] } } };
const upgraded2 = T.ensureLayerTransformKey(opScene, 3, 1, [1, 0, 0, 1, 5, 6]);
assert.strictEqual(upgraded2.f, 1);
approx(upgraded2.props.x, 5);
approx(upgraded2.props.opacity, 0.5);
assert.strictEqual(upgraded2.ease, 2);

// spans: add, replace, remove exact, remove at frame, modes
const spScene = { layerTimeline: {}, cameraTimeline: [] };
T.setLayerTransformKey(spScene, 1, 0, [1, 0, 0, 1, 0, 0], 'linear');
T.setLayerTransformKey(spScene, 1, 4, [1, 0, 0, 1, 40, 0], 'easeinout');
T.setLayerSpan(spScene, 1, 0, 4, 'motion', 'linear');
T.setLayerSpan(spScene, 1, 0, 4, 'shape', 'easeout');
assert.strictEqual(spScene.layerTimeline[1].spans.length, 1, 'same from/to replaces');
assert.strictEqual(spScene.layerTimeline[1].spans[0].kind, 'shape');
assert.strictEqual(spScene.layerTimeline[1].spans[0].ease, 'easeout');
approx(T.sampleLayer(spScene.layerTimeline, 1, 2).props.x, 40 * T.evalEase(0.5, 'easeout'), 1e-6, 'explicit span interpolates');
// outside explicit span holds previous key
approx(T.sampleLayer(spScene.layerTimeline, 1, 3).props.x, T.evalEase(3 / 4, 'easeout') * 40, 1e-6);
T.setLayerTransformKey(spScene, 1, 8, [1, 0, 0, 1, 80, 0], 'linear');
T.setLayerSpan(spScene, 1, 6, 8, 'classic', 'linear');
approx(T.sampleLayer(spScene.layerTimeline, 1, 5).props.x, 40, 1e-6, 'frame 5 holds last key outside spans');
assert.strictEqual(T.removeLayerSpansAt(spScene, 1, 7), true);
assert.strictEqual(spScene.layerTimeline[1].spans.length, 1);
assert.strictEqual(T.removeLayerSpansAt(spScene, 1, 7), false, 'no span at 7 anymore');
assert.strictEqual(T.removeLayerSpan(spScene, 1, 0, 4), true);
assert.strictEqual('spans' in spScene.layerTimeline[1], false, 'removing last span reverts to auto spans');
assert.strictEqual(T.setLayerSpansMode(spScene, 1, 'auto'), false, 'already auto');
assert.strictEqual(T.setLayerSpansMode(spScene, 1, 'hold'), true);
assert.deepStrictEqual(spScene.layerTimeline[1].spans, []);
approx(T.sampleLayer(spScene.layerTimeline, 1, 2).props.x, 0, 1e-6, 'hold only does not interpolate');
assert.strictEqual(T.setLayerSpansMode(spScene, 1, 'hold'), false, 'already hold');
assert.strictEqual(T.setLayerSpansMode(spScene, 1, 'auto'), true);
assert.strictEqual('spans' in spScene.layerTimeline[1], false);
approx(T.sampleLayer(spScene.layerTimeline, 1, 2).props.x, 20, 1e-6, 'auto spans interpolate again');
assert.strictEqual(T.removeLayerSpan(spScene, 1, 0, 4), false, 'no explicit spans to remove');

// clear track removes only requested layer
const clearScene = { layerTimeline: { 0: { keyframes: [] }, 1: { keyframes: [] } } };
assert.strictEqual(T.clearLayerTrack(clearScene, 1), true);
assert.strictEqual('1' in clearScene.layerTimeline, false);
assert.ok('0' in clearScene.layerTimeline);
assert.strictEqual(T.clearLayerTrack(clearScene, 1), false);

// --- Phase 3 frame structure remapping ---
function makeFrScene() {
  const cam = [
    { f: 0, x: 10, y: 0, z: 1, a: 0, e: 1 },
    { f: 2, x: 20, y: 0, z: 1, a: 0, e: 1 },
    { f: 4, x: 40, y: 0, z: 1, a: 0, e: 1 }
  ];
  return {
    cam,
    cameraTimeline: cam,
    layerTimeline: {
      1: {
        keyframes: [
          { f: 0, props: { x: 0 }, ease: 'linear' },
          { f: 2, props: { x: 20 }, ease: 'linear' },
          { f: 4, props: { x: 40 }, ease: 'linear' }
        ],
        spans: [
          { from: 0, to: 2, kind: 'motion', ease: 'linear' },
          { from: 2, to: 4, kind: 'shape', ease: 'easeout' }
        ]
      }
    }
  };
}
// plain insert shifts keys/spans/camera keys at or after insertion point; no new keys
const insScene = makeFrScene();
const insCam = insScene.cam;
assert.strictEqual(T.insertFrames(insScene, 1, 1), true);
assert.deepStrictEqual(insScene.layerTimeline[1].keyframes.map(k => k.f), [0, 3, 5]);
assert.deepStrictEqual(insScene.layerTimeline[1].spans.map(s => [s.from, s.to]), [[0, 3], [3, 5]]);
assert.deepStrictEqual(insScene.cameraTimeline.map(k => k.f), [0, 3, 5]);
assert.strictEqual(insScene.cameraTimeline, insCam, 'camera array identity preserved');
assert.strictEqual(insScene.cam, insCam);
assert.strictEqual(T.insertFrames(insScene, 0, 1), false, 'insert at frame 0 rejected');

// duplicate insert copies keys (layer + camera) at duplicateFrom into each new frame
const dupScene = makeFrScene();
T.insertFrames(dupScene, 1, 2, 0);
const dupKeys = dupScene.layerTimeline[1].keyframes;
assert.deepStrictEqual(dupKeys.map(k => k.f), [0, 1, 2, 4, 6]);
assert.deepStrictEqual(dupKeys.map(k => k.props.x), [0, 0, 0, 20, 40]);
assert.deepStrictEqual(dupScene.layerTimeline[1].spans.map(s => [s.from, s.to]), [[0, 4], [4, 6]]);
assert.deepStrictEqual(dupScene.cameraTimeline.map(k => [k.f, k.x]), [[0, 10], [1, 10], [2, 10], [4, 20], [6, 40]]);
// duplicated key is a deep copy, not shared
dupKeys[1].props.x = 99;
assert.strictEqual(dupKeys[0].props.x, 0);

// delete a keyed frame: drops keys on that frame, shifts later keys, keeps hold mode when spans vanish
const delScene = makeFrScene();
T.deleteFrame(delScene, 2);
assert.deepStrictEqual(delScene.layerTimeline[1].keyframes.map(k => [k.f, k.props.x]), [[0, 0], [3, 40]]);
assert.ok(Array.isArray(delScene.layerTimeline[1].spans), 'explicit spans mode preserved');
assert.strictEqual(delScene.layerTimeline[1].spans.length, 0);
approx(T.sampleLayer(delScene.layerTimeline, 1, 1.5).props.x, 0, 1e-6, 'deleted-span frames hold previous key');
assert.deepStrictEqual(delScene.cameraTimeline.map(k => [k.f, k.x]), [[0, 10], [3, 40]]);

// delete an unkeyed frame inside a span: shrinks spans instead of dropping them
const delInner = makeFrScene();
delInner.layerTimeline[1].keyframes = [
  { f: 0, props: { x: 0 }, ease: 'linear' },
  { f: 4, props: { x: 40 }, ease: 'linear' }
];
delInner.layerTimeline[1].spans = [{ from: 0, to: 4, kind: 'motion', ease: 'linear' }];
T.deleteFrame(delInner, 2);
assert.deepStrictEqual(delInner.layerTimeline[1].keyframes.map(k => k.f), [0, 3]);
assert.deepStrictEqual(delInner.layerTimeline[1].spans, [{ from: 0, to: 3, kind: 'motion', ease: 'linear' }]);
approx(T.sampleLayer(delInner.layerTimeline, 1, 1.5).props.x, 20, 1e-6, 'shrunk span still interpolates');

// delete before spans: spans shift left; spans starting at deleted frame drop
const delBefore = makeFrScene();
delBefore.layerTimeline[1].spans = [{ from: 2, to: 4, kind: 'shape', ease: 'linear' }];
T.deleteFrame(delBefore, 0);
assert.deepStrictEqual(delBefore.layerTimeline[1].keyframes.map(k => k.f), [1, 3]);
assert.deepStrictEqual(delBefore.layerTimeline[1].spans, [{ from: 1, to: 3, kind: 'shape', ease: 'linear' }]);

// range insert: allows at=0, shifts keys/spans/camera keys at or after insertion point
const rangeIns = makeFrScene();
const rangeInsCam = rangeIns.cam;
assert.strictEqual(T.insertFrameRange(rangeIns, 0, 2), true);
assert.deepStrictEqual(rangeIns.layerTimeline[1].keyframes.map(k => k.f), [2, 4, 6]);
assert.deepStrictEqual(rangeIns.layerTimeline[1].spans.map(s => [s.from, s.to]), [[2, 4], [4, 6]]);
assert.deepStrictEqual(rangeIns.cameraTimeline.map(k => k.f), [2, 4, 6]);
assert.strictEqual(rangeIns.cameraTimeline, rangeInsCam, 'range insert keeps camera array identity');
assert.strictEqual(T.insertFrameRange(rangeIns, -1, 1), false, 'negative range insert rejected');
assert.strictEqual(T.insertFrameRange(rangeIns, 1, 0), false, 'zero-count range insert rejected');

// range delete: keys in range drop, later keys shift left, spans collapse like repeated deleteFrame
const rangeDel = makeFrScene();
assert.strictEqual(T.deleteFrameRange(rangeDel, 1, 2), true);
assert.deepStrictEqual(rangeDel.layerTimeline[1].keyframes.map(k => [k.f, k.props.x]), [[0, 0], [2, 40]]);
assert.ok(Array.isArray(rangeDel.layerTimeline[1].spans), 'range delete keeps explicit spans mode');
assert.strictEqual(rangeDel.layerTimeline[1].spans.length, 0);
assert.deepStrictEqual(rangeDel.cameraTimeline.map(k => [k.f, k.x]), [[0, 10], [2, 40]]);
assert.strictEqual(T.deleteFrameRange(rangeDel, 3, 2), false, 'reversed range rejected');
assert.strictEqual(T.deleteFrameRange(rangeDel, -1, 1), false, 'negative range rejected');

// range delete interior of a span shrinks the span without dropping it
const rangeInner = makeFrScene();
rangeInner.layerTimeline[1].keyframes = [
  { f: 0, props: { x: 0 }, ease: 'linear' },
  { f: 4, props: { x: 40 }, ease: 'linear' }
];
rangeInner.layerTimeline[1].spans = [{ from: 0, to: 4, kind: 'motion', ease: 'linear' }];
assert.strictEqual(T.deleteFrameRange(rangeInner, 1, 2), true);
assert.deepStrictEqual(rangeInner.layerTimeline[1].keyframes.map(k => [k.f, k.props.x]), [[0, 0], [2, 40]]);
assert.deepStrictEqual(rangeInner.layerTimeline[1].spans, [{ from: 0, to: 2, kind: 'motion', ease: 'linear' }]);
approx(T.sampleLayer(rangeInner.layerTimeline, 1, 1).props.x, 20, 1e-6, 'shrunk span interpolates');

// swap frames swaps keys and camera keys at those frames
const swScene = makeFrScene();
const swCam = swScene.cam;
T.swapFrames(swScene, 0, 4);
assert.deepStrictEqual(swScene.layerTimeline[1].keyframes.map(k => [k.f, k.props.x]), [[0, 40], [2, 20], [4, 0]]);
assert.deepStrictEqual(swScene.cameraTimeline.map(k => [k.f, k.x]), [[0, 40], [2, 20], [4, 10]]);
assert.strictEqual(swScene.cameraTimeline, swCam);
T.swapFrames(swScene, 1, 1);
assert.deepStrictEqual(swScene.layerTimeline[1].keyframes.map(k => k.f), [0, 2, 4], 'swap same frame is a no-op');

// reorderFrames remaps keys/spans/camera/fx/flash/caps to the new frame positions
{
  const ro = makeFrScene();
  ro.fx = [{ f: 0 }, { f: 2 }];
  ro.flashes = [{ f: 4 }];
  ro.caps = [{ a: 0, b: 1 }, { a: 2, b: 4 }];
  assert.strictEqual(T.reorderFrames(ro, [1, 2, 3, 4, 0]), true);
  assert.deepStrictEqual(ro.layerTimeline[1].keyframes.map(k => [k.f, k.props.x]), [[1, 20], [3, 40], [4, 0]]);
  assert.deepStrictEqual(ro.layerTimeline[1].spans.map(sp => [sp.from, sp.to]), [[1, 3], [1, 4]]);
  assert.deepStrictEqual(ro.cameraTimeline.map(k => [k.f, k.x]), [[1, 20], [3, 40], [4, 10]]);
  assert.deepStrictEqual(ro.fx.map(c => c.f), [1, 4]);
  assert.deepStrictEqual(ro.flashes.map(c => c.f), [3]);
  assert.deepStrictEqual(ro.caps.map(c => [c.a, c.b]), [[0, 4], [1, 3]]);
  assert.strictEqual(T.reorderFrames(ro, [0, 0, 1, 2, 3]), false, 'duplicate order rejected');
  assert.strictEqual(T.reorderFrames(ro, [1, 2]), false, 'short order rejected (must cover all frames)');
  assert.strictEqual(T.reorderFrames(ro, null), false);
}

// --- Motion editor helpers: sampleLayerProp + setLayerEase ---
const meTrack = {
  keyframes: [
    { f: 0, props: { x: 0, y: 5, scaleX: 1, opacity: 0.2 }, ease: 'linear' },
    { f: 4, props: { x: 40, y: 15, scaleX: 2, opacity: 1 }, ease: 'easeout' }
  ],
  spans: [
    { from: 0, to: 4, kind: 'motion', ease: 'linear' },
    { from: 4, to: 8, kind: 'motion', ease: 'easeout' }
  ]
};
approx(T.sampleLayerProp(meTrack, 2, 'x'), 20, 1e-6, 'sampleLayerProp interpolates x');
approx(T.sampleLayerProp(meTrack, 2, 'opacity'), 0.6, 1e-6, 'sampleLayerProp interpolates opacity');
approx(T.sampleLayerProp(meTrack, 8, 'scaleX'), 2, 1e-6, 'sampleLayerProp holds last key');
assert.strictEqual(T.sampleLayerProp({ keyframes: [{ f: 3, props: { x: 1 } }] }, 1, 'x'), null, 'sampleLayerProp null before first key');
assert.strictEqual(T.sampleLayerProp(meTrack, 2, 'missing'), null, 'sampleLayerProp unknown prop null');

const easeScene = { layerTimeline: { 0: JSON.parse(JSON.stringify(meTrack)) } };
assert.strictEqual(T.setLayerEase(easeScene, 0, 0, 'easeinout'), true);
assert.strictEqual(easeScene.layerTimeline[0].keyframes[0].ease, 'easeinout');
assert.strictEqual(easeScene.layerTimeline[0].spans[0].ease, 'easeinout', 'outgoing span ease updated');
assert.strictEqual(easeScene.layerTimeline[0].spans[1].ease, 'easeout', 'other span untouched');
assert.strictEqual(easeScene.layerTimeline[0].keyframes[1].ease, 'easeout', 'other key untouched');
const bezEase = { type: 'cubic-bezier', x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.4 };
assert.strictEqual(T.setLayerEase(easeScene, 0, 4, bezEase), true);
assert.deepStrictEqual(easeScene.layerTimeline[0].keyframes[1].ease, bezEase);
assert.deepStrictEqual(easeScene.layerTimeline[0].spans[1].ease, bezEase);
assert.notStrictEqual(easeScene.layerTimeline[0].keyframes[1].ease, easeScene.layerTimeline[0].spans[1].ease, 'ease object copied per target');
assert.strictEqual(T.setLayerEase(easeScene, 0, 99, 'linear'), false, 'setLayerEase requires existing key');
// implicit spans: key ease still updates
const implicitEase = { layerTimeline: { 0: { keyframes: [{ f: 0, props: { x: 0 }, ease: 'linear' }, { f: 4, props: { x: 40 } }] } } };
assert.strictEqual(T.setLayerEase(implicitEase, 0, 0, 'easein'), true);
assert.strictEqual(implicitEase.layerTimeline[0].keyframes[0].ease, 'easein');
approx(T.sampleLayerProp(implicitEase.layerTimeline[0], 2, 'x'), 10, 1e-6, 'implicit easein sample');

// Phase 5: float-frame timing helpers
{
  const A = require('../js/app/15-timeline-engine.js');
  const frames = [{h:1},{h:2},{h:1}];
  assert(Math.abs(A.rangeDuration(frames, 12, 0, 2) - (1+2+1)/12) < 1e-9, 'range duration sums holds');
  assert(Math.abs(A.timeOfFrame(frames, 2, 12, 0) - (1+2)/12) < 1e-9, 'time of frame uses preceding holds');
  const a = A.frameAtTime(frames, 0.5/12, 12, 0, 2);
  assert(a.index === 0 && Math.abs(a.tFloat - 0.5) < 1e-6, 'frame at first half');
  const b = A.frameAtTime(frames, 1.5/12, 12, 0, 2);
  assert(b.index === 1 && b.tFloat > 1 && b.tFloat < 2, 'frame inside hold');
  const c = A.frameAtTime(frames, (1+2+1)/12 + 0.5, 12, 0, 2);
  assert(c.index === 2 && c.atEnd, 'frame at end clamps');
}
// Filter-stack animation props: fx.<stackItemId>.<param>
{
  const A = require('../js/app/15-timeline-engine.js');
  assert.strictEqual(A.isFxProp('fx.fx_blur_1.r'), true);
  assert.strictEqual(A.isFxProp('x'), false);
  assert.strictEqual(A.isFxProp('fx..r'), false, 'empty id is not a valid fx prop');
  assert.strictEqual(A.isFxProp(null), false);
  assert.deepStrictEqual(A.parseFxProp('fx.fx_blur_1.r'), { id: 'fx_blur_1', param: 'r' });
  assert.deepStrictEqual(A.parseFxProp('fx.a.b.shift'), { id: 'a.b', param: 'shift' });
  assert.strictEqual(A.parseFxProp('fx.nodot'), null);
  assert.strictEqual(A.fxPropKey('item1', 'amt'), 'fx.item1.amt');

  const cleaned = A.cleanProps({ x: 5, opacity: 0.5, 'fx.blur1.r': '7', 'fx.blur1.color': '#ff0000', 'fx.blur1.on': true, junk: 3 });
  assert.deepStrictEqual(cleaned, { x: 5, opacity: 0.5, 'fx.blur1.r': 7, 'fx.blur1.color': '#ff0000' }, 'cleanProps keeps finite numeric and valid color fx props');
  assert.strictEqual(A.hasFxProps(cleaned), true);
  assert.strictEqual(A.hasFxProps({ x: 1 }), false);
  assert.deepStrictEqual(A.fxPropKeys(cleaned), ['fx.blur1.r', 'fx.blur1.color']);
  assert.strictEqual(A.isColorValue('#ff0000'), true);
  assert.strictEqual(A.lerpColor('#ff0000', '#0000ff', 0.5), '#800080');

  // Interpolation across keys (implicit span).
  const fxScene = {
    layerTimeline: {
      2: { keyframes: [
        { f: 0, props: { x: 0, 'fx.blur1.r': 2, 'fx.blur1.color': '#ffffff' } },
        { f: 10, props: { x: 50, 'fx.blur1.r': 12, 'fx.blur1.color': '#000000' } }
      ] }
    }
  };
  const mid = A.sampleLayerTrack(fxScene.layerTimeline[2], 5);
  approx(mid.props.x, 25, 1e-6, 'transform still interpolates');
  approx(mid.props['fx.blur1.r'], 7, 1e-6, 'fx numeric prop interpolates');
  assert.strictEqual(mid.props['fx.blur1.color'], '#808080', 'fx color prop interpolates in RGB');
  assert.strictEqual(A.sampleLayerProp(fxScene.layerTimeline[2], 5, 'fx.blur1.r'), 7);

  // Explicit spans: fx props interpolate inside the span and hold outside.
  const fxSpanScene = {
    layerTimeline: { 0: {
      keyframes: [
        { f: 0, props: { 'fx.g.r': 0 } },
        { f: 4, props: { 'fx.g.r': 20 } },
        { f: 8, props: { 'fx.g.r': 40 } }
      ],
      spans: [{ from: 0, to: 4, kind: 'motion', ease: 'linear' }]
    } }
  };
  approx(A.sampleLayerProp(fxSpanScene.layerTimeline[0], 2, 'fx.g.r'), 10, 1e-6, 'fx prop inside explicit span');
  approx(A.sampleLayerProp(fxSpanScene.layerTimeline[0], 6, 'fx.g.r'), 20, 1e-6, 'fx prop holds outside span');

  // Per-property ease works for fx props too.
  const peScene = {
    layerTimeline: { 0: { keyframes: [
      { f: 0, props: { 'fx.b.r': 0 }, propEase: { 'fx.b.r': 'easein' } },
      { f: 4, props: { 'fx.b.r': 16 } }
    ] } }
  };
  approx(A.sampleLayerProp(peScene.layerTimeline[0], 2, 'fx.b.r'), 4, 1e-6, 'fx prop per-property ease');

  // Transform key writes must preserve animated fx props and opacity on the same key.
  const trScene = { layerTimeline: { 1: { keyframes: [
    { f: 3, props: { x: 1, y: 2, opacity: 0.4, 'fx.blur1.r': 9, 'fx.blur1.color': '#ffffff' }, ease: 'linear' }
  ] } } };
  A.setLayerTransformKey(trScene, 1, 3, A.propsToMatrix({ x: 30, y: 40, rot: 0, scaleX: 1, scaleY: 1 }), 'linear');
  const tk = trScene.layerTimeline[1].keyframes[0];
  assert.strictEqual(tk.props.x, 30);
  assert.strictEqual(tk.props.opacity, 0.4);
  assert.strictEqual(tk.props['fx.blur1.r'], 9, 'fx prop kept on transform key rewrite');
  assert.strictEqual(tk.props['fx.blur1.color'], '#ffffff', 'color fx prop kept on transform key rewrite');

  // Stack override: numeric params only, by matching id, input not mutated.
  const stack = [
    { id: 'blur1', type: 'blur', on: true, r: 6, color: '#ffffff' },
    { id: 'adj1', type: 'adjust', on: true, sat: 100, hue: 0, inv: false }
  ];
  const props = { x: 5, 'fx.blur1.r': 14.5, 'fx.blur1.color': '#123456', 'fx.adj1.sat': 50, 'fx.adj1.inv': 1, 'fx.missing.r': 3 };
  assert.strictEqual(A.fxPropsMatchStack(stack, props), true);
  assert.strictEqual(A.fxPropsMatchStack(stack, { 'fx.missing.r': 3, x: 1 }), false);
  assert.strictEqual(A.fxPropsMatchStack(stack, { 'fx.blur1.color': '#000000' }), true, 'color param matches');
  assert.strictEqual(A.fxPropsMatchStack(stack, { 'fx.blur1.on': true }), false, 'boolean param does not match');
  const out = A.applyFxPropsToStack(stack, props);
  assert.notStrictEqual(out, stack);
  assert.strictEqual(stack[0].r, 6, 'input stack not mutated');
  assert.strictEqual(out[0].r, 14.5);
  assert.strictEqual(out[0].color, '#123456', 'color param overridden by color prop');
  assert.strictEqual(out[1].sat, 50);
  assert.strictEqual(out[1].inv, false, 'boolean param never overridden');
  assert.strictEqual(out.length, 2, 'unknown ids do not add items');

  // fx props survive frame structure edits.
  const editScene = { layerTimeline: { 0: { keyframes: [{ f: 0, props: { 'fx.blur1.r': 2 } }, { f: 4, props: { 'fx.blur1.r': 10 } }], spans: [] } }, cameraTimeline: [], cam: [] };
  A.insertFrames(editScene, 2, 1);
  assert.deepStrictEqual(editScene.layerTimeline[0].keyframes.map(k => k.f), [0, 5]);
  assert.strictEqual(editScene.layerTimeline[0].keyframes[1].props['fx.blur1.r'], 10);
  A.deleteFrame(editScene, 0);
  assert.strictEqual(editScene.layerTimeline[0].keyframes[0].props['fx.blur1.r'], 10);
}
// 2.5D layer transform props (rotX/rotY/rotZ3d/zPos/persp3d)
{
  const A = require('../js/app/15-timeline-engine.js');
  assert.deepStrictEqual(A.LAYER3D_KEYS, ['rotX', 'rotY', 'rotZ3d', 'zPos', 'persp3d']);
  assert.strictEqual(A.DEFAULT_PROPS.persp3d, 800);
  const c = A.cleanProps({ x: 1, rotX: '15', rotY: 0, rotZ3d: -30, zPos: 40.5, persp3d: 600, opacity: 1, junk: 9 });
  assert.deepStrictEqual(c, { x: 1, opacity: 1, rotX: 15, rotY: 0, rotZ3d: -30, zPos: 40.5, persp3d: 600 });
  assert.strictEqual(A.cleanProps({ rotX: true }).rotX, undefined, 'boolean 3D props dropped');
  assert.strictEqual(A.has3DProps({ rotY: 10 }), true);
  assert.strictEqual(A.has3DProps({ x: 1, opacity: 0.5 }), false);
  assert.strictEqual(A.hasTransformProps({ rotY: 10 }), false, '3D props alone are not 2D transform props');

  // Interpolation + implicit spans.
  const scene3d = { layerTimeline: { 0: { keyframes: [
    { f: 0, props: { x: 0, rotY: 0, persp3d: 800 } },
    { f: 10, props: { x: 100, rotY: 60, persp3d: 400 } }
  ] } } };
  const s5 = A.sampleLayerTrack(scene3d.layerTimeline[0], 5);
  approx(s5.props.rotY, 30, 1e-6, 'rotY interpolates');
  approx(s5.props.persp3d, 600, 1e-6, 'persp3d interpolates');
  approx(s5.props.x, 50, 1e-6, '2D transform still interpolates');
  assert.strictEqual(A.sampleLayerTrack(scene3d.layerTimeline[0], 0).props.rotY, 0);

  // Per-property ease with default persp3d when key b has no explicit persp3d.
  const pe3d = { layerTimeline: { 0: { keyframes: [
    { f: 0, props: { rotX: 0 }, propEase: { rotX: 'easein' } },
    { f: 4, props: { rotX: 12 } }
  ] } } };
  approx(A.sampleLayerProp(pe3d.layerTimeline[0], 2, 'rotX'), 3, 1e-6, '3D prop per-property ease');

  // Transform key rewrite preserves 3D props on the same key.
  const tr3d = { layerTimeline: { 1: { keyframes: [
    { f: 2, props: { x: 1, y: 2, rotX: 12, rotY: 34, persp3d: 500 }, ease: 'linear' }
  ] } } };
  A.setLayerTransformKey(tr3d, 1, 2, A.propsToMatrix({ x: 9, y: 8, rot: 0, scaleX: 1, scaleY: 1 }), 'linear');
  const k2 = tr3d.layerTimeline[1].keyframes[0];
  assert.strictEqual(k2.props.x, 9);
  assert.strictEqual(k2.props.rotX, 12);
  assert.strictEqual(k2.props.rotY, 34);
  assert.strictEqual(k2.props.persp3d, 500);
  assert.strictEqual(k2.props.y, 8);
}
// Keyframe interpolation modes (auto / linear / hold) and per-property curve presets
{
  const A = require('../js/app/15-timeline-engine.js');
  // implicit: hold holds the start key value until the next key
  const holdScene = { layerTimeline: { 0: { keyframes: [
    { f: 0, props: { x: 0 }, ease: 'easeinout' },
    { f: 10, props: { x: 100 }, ease: 'easeinout' }
  ] } } };
  A.setLayerKeyMode(holdScene, 0, 0, 'hold');
  assert.strictEqual(holdScene.layerTimeline[0].keyframes[0].mode, 'hold');
  approx(A.sampleLayerProp(holdScene.layerTimeline[0], 5, 'x'), 0, 1e-9, 'hold key holds value at midpoint');
  approx(A.sampleLayerProp(holdScene.layerTimeline[0], 9.9, 'x'), 0, 1e-9, 'hold key holds value near next key');

  // explicit span with easein: key mode linear overrides ease
  const linScene = { layerTimeline: { 0: {
    keyframes: [
      { f: 0, props: { x: 0 }, ease: 'easein', mode: 'linear' },
      { f: 10, props: { x: 100 }, ease: 'easein' }
    ],
    spans: [{ from: 0, to: 10, kind: 'motion', ease: 'easein' }]
  } } };
  approx(A.sampleLayerProp(linScene.layerTimeline[0], 5, 'x'), 50, 1e-9, 'linear key mode overrides easein span');

  // explicit span with hold
  const spanHold = { layerTimeline: { 0: {
    keyframes: [
      { f: 0, props: { x: 10 }, mode: 'hold' },
      { f: 10, props: { x: 110 } }
    ],
    spans: [{ from: 0, to: 10, kind: 'motion', ease: 'linear' }]
  } } };
  approx(A.sampleLayerProp(spanHold.layerTimeline[0], 7, 'x'), 10, 1e-9, 'hold key mode overrides explicit span');

  // auto mode uses ease (smoothstep midpoint = 0.5, easein midpoint = 0.25)
  const autoScene = { layerTimeline: { 0: { keyframes: [
    { f: 0, props: { x: 0 }, ease: 'easein' },
    { f: 10, props: { x: 100 } }
  ] } } };
  approx(A.sampleLayerProp(autoScene.layerTimeline[0], 5, 'x'), 25, 1e-6, 'auto mode uses key ease');
  A.setLayerKeyMode(autoScene, 0, 0, 'hold');
  approx(A.sampleLayerProp(autoScene.layerTimeline[0], 5, 'x'), 0, 1e-9, 'switching to hold applies immediately');
  A.setLayerKeyMode(autoScene, 0, 0, 'auto');
  assert.strictEqual(autoScene.layerTimeline[0].keyframes[0].mode, undefined, 'auto removes mode field');
  approx(A.sampleLayerProp(autoScene.layerTimeline[0], 5, 'x'), 25, 1e-6, 'auto restores ease');

  // re-writing a key via setLayerKey preserves its interpolation mode, and setLayerEase resets hold/linear to auto
  A.setLayerKey(autoScene, 0, 0, { x: 5 }, 'easein');
  assert.strictEqual(autoScene.layerTimeline[0].keyframes[0].mode, undefined);
  A.setLayerKeyMode(autoScene, 0, 0, 'linear');
  A.setLayerKey(autoScene, 0, 0, { x: 5 }, 'easein');
  assert.strictEqual(autoScene.layerTimeline[0].keyframes[0].mode, 'linear', 'setLayerKey preserves mode');
  A.setLayerEase(autoScene, 0, 0, 'easeout');
  assert.strictEqual(autoScene.layerTimeline[0].keyframes[0].mode, undefined, 'setLayerEase clears linear/hold override');

  // per-property curve preset: hold on x only, y still interpolates
  const propCurve = { layerTimeline: { 0: { keyframes: [
    { f: 0, props: { x: 0, y: 0 }, propEase: { x: 'hold' } },
    { f: 10, props: { x: 100, y: 100 } }
  ] } } };
  assert.strictEqual(A.sampleLayerProp(propCurve.layerTimeline[0], 5, 'x'), 0);
  approx(A.sampleLayerProp(propCurve.layerTimeline[0], 5, 'y'), 50, 1e-9, 'per-property hold only affects x');
  A.setLayerKeyMode(propCurve, 0, 0, 'bezier');
  assert.strictEqual(propCurve.layerTimeline[0].keyframes[0].mode, 'bezier');
  assert.strictEqual(A.setLayerKeyMode(propCurve, 0, 99, 'hold'), null, 'missing key returns null');
}
// Tween object path: per-point outgoing segment ease, guideLayer cleaning, vector shape → path
{
  const A = require('../js/app/15-timeline-engine.js');
  const path = [
    { x: 0, y: 0, ease: 'hold', hOut: { x: 100 / 3, y: 0 } },
    { x: 100, y: 0, ease: 'linear', hIn: { x: -100 / 3, y: 0 }, hOut: { x: 100 / 3, y: 0 } },
    { x: 200, y: 0, hIn: { x: -100 / 3, y: 0 } }
  ];
  // first segment hold: at u=0.25 stays at start point
  const p0 = A.sampleTweenPath(path, 0.25);
  approx(p0.x, 0, 1e-9, 'first path segment hold keeps start point');
  approx(p0.y, 0, 1e-9, 'first path segment hold keeps start y');
  // u=0.75 is halfway inside second (linear) segment (collinear control points) → x=150
  const p1 = A.sampleTweenPath(path, 0.75);
  approx(p1.x, 150, 1e-6, 'second path segment linear midpoint x');

  // cleanTweenConfig keeps guideLayer and drops invalid/negative values
  const tw = A.cleanTweenConfig({ rotateDir: 'cw', orient: true, orientOffset: 90, guideLayer: 2, path });
  assert.strictEqual(tw.rotateDir, 'cw');
  assert.strictEqual(tw.orient, true);
  assert.strictEqual(tw.orientOffset, 90);
  assert.strictEqual(tw.guideLayer, 2);
  assert.strictEqual(tw.path.length, 3);
  assert.strictEqual(A.cleanTweenConfig({ guideLayer: -1 }), null, 'negative guideLayer dropped');
  assert.strictEqual(A.cleanTweenConfig({ guideLayer: 'x' }), null, 'non-numeric guideLayer dropped');

  // Vector shape (bezier nodes) → tween path: corner nodes get zero handles, smooth get defaults/handles
  const vp = A.tweenPathFromVectorShape({ p: [
    [10, 20, 0.6, 0, 0, 0, 0, 'corner'],
    [110, 20, 0.6, -5, 0, 8, 4],
    [210, 120, 0.6, 3, 2]
  ] });
  assert.strictEqual(vp.length, 3);
  assert.deepStrictEqual(vp[0].hIn, { x: 0, y: 0 });
  assert.deepStrictEqual(vp[0].hOut, { x: 0, y: 0 });
  assert.deepStrictEqual(vp[1].hIn, { x: -5, y: 0 });
  assert.deepStrictEqual(vp[1].hOut, { x: 8, y: 4 });
  assert.strictEqual(vp[2].hIn.x, 3);

  // Explicit motion span with path: sampled x/y follow the path with segment eases
  const scene = { layerTimeline: { 0: {
    keyframes: [
      { f: 0, props: { x: 0, y: 0, rot: 0 } },
      { f: 10, props: { x: 200, y: 100, rot: 0 } }
    ],
    spans: [{ from: 0, to: 10, kind: 'motion', ease: 'linear', tween: { path: [
      { x: 0, y: 0, ease: 'hold', hOut: { x: 100 / 3, y: 0 } },
      { x: 100, y: 0, hIn: { x: -100 / 3, y: 0 }, hOut: { x: 100 / 3, y: 0 } },
      { x: 200, y: 0, hIn: { x: -100 / 3, y: 0 } }
    ] } }]
  } } };
  const mid = A.sampleLayerTrack(scene.layerTimeline[0], 4);
  approx(mid.props.x, 0, 1e-6, 'hold first path segment holds x at t=0.4');
  approx(mid.props.y, 0, 1e-6, 'hold first path segment holds y at t=0.4');
  const late = A.sampleLayerTrack(scene.layerTimeline[0], 8);
  approx(late.props.x, 160, 1e-5, 'path sampled inside second segment at t=0.8 (x=160)');
}

console.log('Timeline engine tests passed.');
