// Unit tests for js/app/19-project-schema.js (Node, no browser).
const assert = require('assert');
const S = require('../js/app/19-project-schema.js');

const clone = v => JSON.parse(JSON.stringify(v));
const scene1 = () => ({
  n: 'Main',
  LM: [{ n: 'BG' }, { n: 'Hero', rig: { j: {} } }],
  frames: [{ h: 2, c: ['data:image/png;base64,AA', 'data:image/png;base64,BB'], v: { 1: [{ p: [[0, 0]], c: '#f00' }] } }],
  fps: 24,
  cam: [{ f: 0, x: 1, y: 2, z: 1 }]
});

// --- v2 + tlv1 migration ---
let v2 = {
  v: 2, tlv: 1, si: 0, w: 640, h: 360, poses: [{ n: 'P1', d: {} }], props: [], flashes: [],
  scenes: [Object.assign(scene1(), {
    up: { syms: [{ n: 'Walk', frames: [], srcFrames: [{ h: 1, c: [], rig: {}, v: {} }] }] }
  })]
};
let res = S.prepare(clone(v2));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.fromVersion, 2);
assert.strictEqual(res.project.v, 3);
assert.strictEqual(res.project.format, 'flipbook');
assert.strictEqual(res.project.tlv, 1);
assert.ok(res.notes.some(n => /v2/.test(n)));
const sym = res.project.scenes[0].up.symbols[0];
assert.ok(sym.id, 'symbol gets an id');
assert.strictEqual(sym.n, 'Walk');
assert.strictEqual(sym.name, 'Walk');
assert.strictEqual(sym.type, 'graphic');
assert.strictEqual(sym.ver, 1);
assert.strictEqual(res.project.scenes[0].up.syms, res.project.scenes[0].up.symbols);
assert.strictEqual(res.project.scenes[0].LM[1].type, 'rig');
assert.strictEqual(res.project.scenes[0].LM[0].blend, 'source-over');
assert.deepStrictEqual(res.project.scenes[0].cameraTimeline, [{ f: 0, x: 1, y: 2, z: 1 }]);
assert.strictEqual(res.project.scenes[0].frames[0].v[1][0].c, '#f00');
assert.strictEqual(res.project.library, undefined, 'library not required on load');

// Round-trip canonical v3 is stable.
res = S.finalize(res.project);
assert.ok(Array.isArray(res.library));
assert.strictEqual(res.library.length, 1);
const json = JSON.stringify(res);
const again = S.prepare(JSON.parse(json));
assert.strictEqual(again.ok, true);
assert.strictEqual(again.fromVersion, 3);
assert.deepStrictEqual(again.warnings, []);
assert.deepStrictEqual(again.notes, []);
assert.strictEqual(JSON.stringify(again.project), json);

// --- v1 migration ---
let v1 = {
  v: 1, w: 800, h: 600, si: 0,
  scenes: [{
    n: 'Old',
    LM: [{ n: 'A' }],
    frames: [{ h: 1, c: ['data:image/png;base64,AA'] }],
    up: { syms: [{ n: 'NestedCycle', nested: true, frames: [] }] }
  }]
};
res = S.prepare(clone(v1));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.fromVersion, 1);
assert.strictEqual(res.project.v, 3);
assert.strictEqual(res.project.scenes[0].up.symbols[0].type, 'movieclip');
assert.ok(res.notes.some(n => /v1/.test(n)));

// --- timeline-v1 marker without explicit version -> v2 migration ---
let tlv = { tlv: 1, w: 320, h: 240, scenes: [scene1()] };
res = S.prepare(clone(tlv));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.fromVersion, 2);
assert.strictEqual(res.project.v, 3);
assert.ok(res.notes.some(n => /timeline-v1/i.test(n)));

// --- legacy flat project (frames at top level) ---
let flat = {
  w: 500, h: 400, si: 0,
  LM: [{ n: 'Color' }, { n: 'Lines' }],
  frames: [{ h: 1, c: ['data:image/png;base64,AA', 'data:image/png;base64,BB'] }],
  tk: { 1: [{ f: 0, 4: 10 }] }
};
res = S.prepare(clone(flat));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.fromVersion, 0);
assert.strictEqual(res.project.scenes.length, 1);
assert.strictEqual(res.project.scenes[0].frames.length, 1);
assert.strictEqual(res.project.scenes[0].frames[0].c.length, 2);
assert.strictEqual(res.project.scenes[0].tk[1][0][4], 10);
assert.strictEqual(res.project.frames, undefined);
assert.ok(res.notes.some(n => /flat/i.test(n)));

// --- old nested-cycle layer data and project-level symbols survive ---
let nested = {
  v: 1, w: 640, h: 360, si: 0,
  symbols: [{ id: 'clip1', name: 'Clip', frames: ['data:image/png;base64,AA'] }],
  scenes: [{
    n: 'Nested', LM: [{ n: 'Inst', type: 'symbol', symId: 'clip1', nest: { srcFrames: [{ h: 1, c: [] }] } }],
    frames: [{ h: 1, c: ['data:image/png;base64,AA'] }]
  }]
};
res = S.prepare(clone(nested));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.project.symbols, undefined);
assert.strictEqual(res.project.library.length, 1);
assert.strictEqual(res.project.library[0].id, 'clip1');
assert.strictEqual(res.project.scenes[0].up.symbols.length, 1);
assert.strictEqual(res.project.scenes[0].up.symbols[0].id, 'clip1');
assert.ok(res.project.scenes[0].LM[0].nest.srcFrames);
assert.strictEqual(res.project.scenes[0].LM[0].symId, 'clip1');
// Re-preparing must not duplicate or rename the shared library id.
const againNested = S.prepare(clone(res.project));
assert.strictEqual(againNested.ok, true, againNested.errors.join('; '));
assert.strictEqual(againNested.project.scenes[0].up.symbols[0].id, 'clip1');
assert.strictEqual(againNested.project.library.length, 1);

// Shared symbol id across multiple scenes must not be renamed.
let shared = S.finalize({
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0,
  scenes: [
    { n: 'A', LM: [{ n: 'L' }], frames: [{ h: 1, c: [] }], up: { symbols: [{ id: 's1', name: 'S', frames: [] }] } },
    { n: 'B', LM: [{ n: 'L' }], frames: [{ h: 1, c: [] }], up: { symbols: [{ id: 's1', name: 'S', frames: [] }] } }
  ]
});
assert.strictEqual(shared.scenes[0].up.symbols[0].id, 's1');
assert.strictEqual(shared.scenes[1].up.symbols[0].id, 's1');
assert.strictEqual(shared.library.length, 1);

// --- healing: missing layers/frames/camera, invalid si ---
let rough = { v: 1, w: 300, h: 200, si: 99, scenes: [{ n: 'Bare' }] };
res = S.prepare(clone(rough));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.project.si, 0);
assert.strictEqual(res.project.scenes[0].LM.length, 2);
assert.strictEqual(res.project.scenes[0].frames.length, 1);
assert.ok(res.warnings.length > 0);

// --- validation errors are plain language ---
assert.strictEqual(S.prepare(null).ok, false);
assert.ok(/JSON object/.test(S.prepare(null).errors[0]));
assert.strictEqual(S.prepare([]).ok, false);

let emptyScenes = { v: 3, format: 'flipbook', w: 100, h: 100, scenes: [] };
res = S.prepare(emptyScenes);
assert.strictEqual(res.ok, false);
assert.ok(res.errors.some(e => /no scenes/i.test(e)));

let future = { v: 4, w: 100, h: 100, scenes: [scene1()] };
res = S.prepare(clone(future));
assert.strictEqual(res.ok, false);
assert.ok(/newer app version/i.test(res.errors[0]));
assert.strictEqual(res.fromVersion, 4);

let badDim = { v: 2, tlv: 1, w: -5, h: 0, scenes: [scene1()] };
res = S.prepare(clone(badDim));
assert.strictEqual(res.ok, false);
assert.ok(res.errors.some(e => /canvas size is invalid/i.test(e)));

let badLibrary = { v: 3, w: 100, h: 100, scenes: [scene1()], library: 'oops' };
res = S.prepare(clone(badLibrary));
assert.strictEqual(res.ok, false);
assert.ok(res.errors.some(e => /symbol library is damaged/i.test(e)));

let badAssets = { v: 3, w: 100, h: 100, scenes: [scene1()], assets: [] };
res = S.prepare(clone(badAssets));
assert.strictEqual(res.ok, false);
assert.ok(res.errors.some(e => /assets section is damaged/i.test(e)));

let badScene = { v: 2, w: 100, h: 100, scenes: ['nope'] };
res = S.prepare(clone(badScene));
assert.strictEqual(res.ok, false);
assert.ok(res.errors.some(e => /Scene 1 is not a valid scene/i.test(e)));

// --- classify ---
assert.strictEqual(S.classify({ scenes: [{}] }), 'project');
assert.strictEqual(S.classify({ frames: [{}] }), 'flatProject');
assert.strictEqual(S.classify({ joints: {}, render_order: [] }), 'rigSpec');
assert.strictEqual(S.classify({ presets: {} }), 'poseLibrary');
assert.strictEqual(S.classify({}), 'unknown');

// --- optional v3 fields survive prepare/finalize ---
let withExtras = {
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0,
  assets: { images: [], audio: [], fonts: [] },
  scenes: [Object.assign(scene1(), { up: { symbols: [] } })]
};
res = S.prepare(clone(withExtras));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.deepStrictEqual(res.project.assets, { images: [], audio: [], fonts: [] });
const fin = S.finalize(res.project);
assert.strictEqual(fin.assets.images.length, 0);
assert.deepStrictEqual(fin.library, []);

// symbol type checks follow

// --- symbol types / button states survive normalize ---
let typed = {
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0,
  library: [
    { id: 'g1', name: 'G', type: 'graphic', frames: [] },
    { id: 'm1', name: 'M', type: 'movieclip', frames: [] },
    { id: 'b1', name: 'B', type: 'button', frames: [], buttonStates: ['up','over','down','hit'], buttonMap: {up:0,over:1,down:2,hit:3} }
  ],
  scenes: [Object.assign(scene1(), { up: { symbols: [{ id:'b2', name:'B2', type:'button', frames:[] }] } })]
};
res = S.prepare(clone(typed));
assert.strictEqual(res.ok, true, res.errors.join('; '));
const libTypes = Object.fromEntries((res.project.library||[]).map(s=>[s.id,s.type]));
assert.deepStrictEqual(libTypes, { g1:'graphic', m1:'movieclip', b1:'button' });
const b1 = (res.project.library||[]).find(s=>s.id==='b1');
assert.deepStrictEqual(b1.buttonStates, ['up','over','down','hit']);
assert.strictEqual((res.project.scenes[0].up.symbols||[]).find(s=>s.id==='b2').type, 'button');
// --- frame poseKey (12/24 dual-track pose marks) survives schema prepare/finalize ---
let poseProject = {
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0,
  scenes: [Object.assign(scene1(), {
    frames: [
      { h: 1, c: [], poseKey: true },
      { h: 1, c: [] },
      { h: 1, c: [], poseKey: true }
    ]
  })]
};
res = S.prepare(clone(poseProject));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.deepStrictEqual(res.project.scenes[0].frames.map(f => !!f.poseKey), [true, false, true]);
const poseFin = S.finalize(clone(res.project));
assert.deepStrictEqual(poseFin.scenes[0].frames.map(f => !!f.poseKey), [true, false, true]);

// --- audio asset library + 8-slot mouth persistence normalization (queue 37 pass 2) ---
const wavUri = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=';
let audioProj = {
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0,
  audioAssets: [
    { id: 'a1', n: 'Voice', d: wavUri, mime: 'audio/wav', dur: 1.5, size: 44, kind: 'recording' },
    { id: 'a2', n: 'Bad', d: 'data:text/plain;base64,AAAA' },
    { id: 'a3', n: 'Silent', d: wavUri }
  ],
  scenes: [Object.assign(scene1(), { mouth: ['x', 'y'] })]
};
res = S.prepare(clone(audioProj));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.project.audioAssets.length, 2);
assert.deepStrictEqual(res.project.audioAssets.map(a => a.id), ['a1', 'a3']);
assert.strictEqual(res.project.audioAssets[0].n, 'Voice');
assert.strictEqual(res.project.audioAssets[0].kind, 'recording');
assert.ok(Math.abs(res.project.audioAssets[0].dur - 1.5) < 1e-9);
assert.strictEqual(res.project.scenes[0].mouth.length, 8);
assert.strictEqual(res.project.scenes[0].mouth[0], 'x');
assert.strictEqual(res.project.scenes[0].mouth[7], '');
let manyMouth = { v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, scenes: [Object.assign(scene1(), { mouth: ['1','2','3','4','5','6','7','8','9'] })] };
res = S.prepare(manyMouth);
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.project.scenes[0].mouth.length, 8);
const audioFin = S.finalize(clone(res.project));
assert.ok(Array.isArray(audioFin.audioAssets));
let badAudioProj = { v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, audioAssets: { nope: true }, scenes: [scene1()] };
res = S.prepare(badAudioProj);
// prepare silently replaces non-array audioAssets, but validate reports it as damaged
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.ok(Array.isArray(res.project.audioAssets));


// --- saved styles normalization (queue 38 pass 1) ---
let styleProj = {
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0,
  styles: [
    { name: ' Hero ink ', settings: { col: '#ff0000', sz: 12, sm: 55, txtOutline: true, drawMode: 'merge-raster', extra: { nested: 1 }, bad: null } },
    { name: '', settings: { col: '#000000' } },
    { name: 'Bad settings', settings: 'nope' },
    null,
    { name: 'MaxLen', settings: { col: 'x'.repeat(200) } }
  ],
  scenes: [scene1()]
};
res = S.prepare(clone(styleProj));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.project.styles.length, 4);
assert.strictEqual(res.project.styles[0].name, 'Hero ink');
assert.deepStrictEqual(res.project.styles[0].settings, { col: '#ff0000', sz: 12, sm: 55, txtOutline: true, drawMode: 'merge-raster' });
assert.strictEqual(res.project.styles[1].name, 'Style 2');
assert.deepStrictEqual(res.project.styles[1].settings, { col: '#000000' });
assert.strictEqual(res.project.styles[2].name, 'Bad settings');
assert.deepStrictEqual(res.project.styles[2].settings, {}); // Bad settings -> empty object
assert.strictEqual(res.project.styles[3].name, 'MaxLen');
assert.strictEqual(res.project.styles[3].settings.col.length, 80);
const styleFin = S.finalize(clone(res.project));
assert.ok(Array.isArray(styleFin.styles));
let noStyles = { v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, scenes: [scene1()] };
res = S.prepare(noStyles);
assert.deepStrictEqual(res.project.styles, []);
let badStyles = { v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, styles: { oops: true }, scenes: [scene1()] };
res = S.prepare(badStyles);
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.deepStrictEqual(res.project.styles, []);

// --- saved vector brush library normalization (post-57 C7) ---
let brushProj = {
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0,
  vectorBrushes: [
    { name: '  My Ink  ', cap: 'square', join: 'bevel', taperStart: 9, taperEnd: 0.02, widthProfile: 'pressure' },
    { name: 'my ink', cap: 'butt', join: 'miter', taperStart: 1, taperEnd: 1, widthProfile: 'uniform' },
    { name: '', cap: 'round' },
    null,
    { name: 'Weird', cap: 'x', join: 'y', taperStart: 'bad', taperEnd: null, widthProfile: 'z' }
  ],
  scenes: [scene1()]
};
res = S.prepare(clone(brushProj));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.project.vectorBrushes.length, 2);
assert.deepStrictEqual(res.project.vectorBrushes[0], { name: 'My Ink', cap: 'square', join: 'bevel', taperStart: 2, taperEnd: 0.05, widthProfile: 'pressure' });
assert.deepStrictEqual(res.project.vectorBrushes[1], { name: 'Weird', cap: 'round', join: 'round', taperStart: 1, taperEnd: 1, widthProfile: 'uniform' });
assert.ok(Array.isArray(S.finalize(clone(res.project)).vectorBrushes));
let noBrushes = { v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, scenes: [scene1()] };
res = S.prepare(noBrushes);
assert.deepStrictEqual(res.project.vectorBrushes, []);
assert.ok(Array.isArray(S.finalize({ v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, scenes: [scene1()] }).vectorBrushes));
let badBrushVal = S.validate({ v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, vectorBrushes: { oops: true }, scenes: [scene1()] });
assert.strictEqual(badBrushVal.ok, false);
assert.ok(badBrushVal.errors.some(e => /vector brush library/.test(e)));

// --- post-57 C9: scene user guides sanitize/round-trip ---
let guideProj = {
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0,
  scenes: [Object.assign(scene1(), {
    guides: [
      { axis: 'v', pos: '42.126' },
      { axis: 'h', pos: -5, locked: true },
      { axis: 'x', pos: 10 },
      { axis: 'v', pos: 'nope' },
      null,
      { dir: 'horizontal', pos: 77.5 }
    ],
    guidesHidden: 1,
    guidesLocked: 0
  })]
};
res = S.prepare(clone(guideProj));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.deepStrictEqual(res.project.scenes[0].guides, [
  { axis: 'v', pos: 42.13 },
  { axis: 'h', pos: 0, locked: true },
  { axis: 'h', pos: 77.5 }
]);
assert.strictEqual(res.project.scenes[0].guidesHidden, true);
assert.strictEqual(res.project.scenes[0].guidesLocked, false);
let guideFin = S.finalize(clone(res.project));
assert.deepStrictEqual(guideFin.scenes[0].guides, res.project.scenes[0].guides);
assert.strictEqual(S.finalize({ v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, scenes: [scene1()] }).scenes[0].guides.length, 0);
const manyGuides = [];
for (let i = 0; i < 260; i++) manyGuides.push({ axis: i % 2 ? 'v' : 'h', pos: i });
assert.strictEqual(S.safeGuides(manyGuides).length, 200);
assert.deepStrictEqual(S.safeGuides('bad'), []);

// --- post-57 C20: FX presets carrying captured animation, symbol params and thumbnails ---
let fxProj = {
  v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, scenes: [scene1()],
  fxPresets: [{
    name: 'AnimLook',
    thumb: 'data:image/png;base64,AAAA',
    data: {
      blur: 4,
      anim: { keyframes: [{ f: 0, props: { x: 10, y: 20 } }, { f: 4, props: { x: 100, y: 50 }, ease: 'linear' }], spans: [{ from: 0, to: 4, kind: 'motion', ease: 'linear' }] },
      symbol: { symId: 'sym_a', symX: 12, symY: 34, symZ: 1.5, symSY: 2, symA: 15, symRate: 2, symOff: 1, symOp: 0.8, symProp: true, symLoop: 'loop', symBlend: 'screen', symBtnState: 'over' }
    }
  }]
};
res = S.prepare(clone(fxProj));
assert.strictEqual(res.ok, true, res.errors.join('; '));
assert.strictEqual(res.project.fxPresets.length, 1);
assert.strictEqual(res.project.fxPresets[0].thumb, 'data:image/png;base64,AAAA');
assert.strictEqual(res.project.fxPresets[0].data.anim.keyframes.length, 2);
assert.strictEqual(res.project.fxPresets[0].data.anim.spans[0].to, 4);
assert.strictEqual(res.project.fxPresets[0].data.symbol.symId, 'sym_a');
assert.strictEqual(res.project.fxPresets[0].data.symbol.symRate, 2);
let fxFin = S.finalize(clone(res.project));
assert.deepStrictEqual(fxFin.fxPresets, fxProj.fxPresets, 'FX preset animation/symbol/thumb round-trips through schema');
let fxBad = S.validate({ v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, fxPresets: { oops: true }, scenes: [scene1()] });
assert.strictEqual(fxBad.ok, false);
assert.ok(fxBad.errors.some(e => /FX presets/.test(e)));

// --- post-57 C21: per-bone velocity blur mask sanitization + pass-through ---
let maskProj = { v: 3, format: 'flipbook', tlv: 1, w: 100, h: 100, si: 0, scenes: [Object.assign(scene1(), { LM: [{ n: 'Rig', velblur: true, velblurLimbs: true, velblurMask: { lArm: false, rArm: 1, bogus: true } }, { n: 'Bad', velblurMask: 'oops' }] })] };
let maskRes = S.prepare(clone(maskProj));
assert.strictEqual(maskRes.ok, true, maskRes.errors.join('; '));
maskRes = S.prepare(clone(maskRes.project));
assert.deepStrictEqual(maskRes.project.scenes[0].LM[0].velblurMask, { lArm: false, rArm: true });
assert.strictEqual(maskRes.project.scenes[0].LM[1].velblurMask, undefined);
let maskFin = S.finalize(clone(maskRes.project));
assert.deepStrictEqual(maskFin.scenes[0].LM[0].velblurMask, { lArm: false, rArm: true });

console.log('PROJECT SCHEMA TESTS PASSED');
