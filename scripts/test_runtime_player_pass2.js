const assert = require('assert');
const vm = require('vm');
const fs = require('fs');

const runtimeCode = fs.readFileSync('./js/app/22-runtime-player.js', 'utf8');
const schemaCode = fs.readFileSync('./js/app/19-project-schema.js', 'utf8');

assert.ok(!/eval\s*\(/.test(runtimeCode), 'runtime player must not call eval()');
assert.ok(!/new\s+Function\s*\(/.test(runtimeCode), 'runtime player must not construct Function()');

const sandbox = {};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
sandbox.console = console;
vm.createContext(sandbox);
vm.runInContext(runtimeCode, sandbox);
vm.runInContext(schemaCode, sandbox);

const R = sandbox.AvaRuntimePlayer;
const Schema = sandbox.AvaProjectSchema;
assert.ok(R, 'AvaRuntimePlayer present');
assert.ok(Schema, 'AvaProjectSchema present');
assert.strictEqual(R.version, 2);
assert.deepEqual(R.SYMBOL_STATES, ['idle', 'play', 'hover', 'down']);
assert.ok(R.ACTION_TYPES.includes('gotoandplay') && R.ACTION_TYPES.includes('stop') && R.ACTION_TYPES.includes('label'));

/* ---- Action validation / sanitization ---- */
let v = R.validateAction({ type: 'goto', target: 5 });
assert.strictEqual(v.ok, true);
assert.deepEqual(v.action, { type: 'goto', target: 5 });
assert.strictEqual(R.validateAction({ type: 'goto', target: 'hit' }).action.target, 'hit');
assert.strictEqual(R.validateAction({ type: 'goto', value: 3 }).action.target, 3);
assert.strictEqual(R.validateAction({ type: 'gotoAndPlay', target: 2 }).action.type, 'gotoandplay');
assert.strictEqual(R.validateAction({ type: 'goto-and-stop', target: 'end' }).action.type, 'gotoandstop');
assert.strictEqual(R.validateAction({ type: 'goto' }).ok, false);
assert.strictEqual(R.validateAction(null).ok, false);
assert.strictEqual(R.validateAction({ type: 'eval', target: 'alert(1)' }).ok, false);
assert.strictEqual(R.validateAction({ type: 'javascript', target: 'x' }).ok, false);
assert.strictEqual(R.validateAction({ type: 'stop', code: 'alert(1)' }).ok, false);
assert.strictEqual(R.validateAction({ type: 'stop', script: 'x' }).ok, false);
assert.strictEqual(R.validateAction({ type: 'doesnotexist' }).ok, false);

assert.strictEqual(R.validateAction({ type: 'play' }).action.type, 'play');
assert.strictEqual(R.validateAction({ type: 'stop' }).action.type, 'stop');
assert.strictEqual(R.validateAction({ type: 'pause' }).action.type, 'pause');
assert.strictEqual(R.validateAction({ type: 'nextFrame' }).action.type, 'nextframe');
assert.strictEqual(R.validateAction({ type: 'prevFrame' }).action.type, 'prevframe');
assert.strictEqual(R.validateAction({ type: 'label', target: 'intro' }).action.target, 'intro');
assert.strictEqual(R.validateAction({ type: 'gotolabel', target: 'intro' }).ok, true);
assert.strictEqual(R.validateAction({ type: 'gotolabel' }).ok, false);

v = R.validateAction({ type: 'setSymbolState', symbolId: 'hero', state: 'running' });
assert.strictEqual(v.ok, true);
assert.strictEqual(v.action.state, 'play');
assert.strictEqual(R.validateAction({ type: 'setsymbolstate', symbolId: 'hero', state: 'over' }).action.state, 'hover');
assert.strictEqual(R.validateAction({ type: 'setsymbolstate', symbolId: 'hero', state: 'down', frame: 2.6 }).action.frame, 3);
assert.strictEqual(R.validateAction({ type: 'setsymbolstate', symbolId: 'hero', state: 'weird' }).ok, false);
assert.strictEqual(R.validateAction({ type: 'setsymbolstate', symbolId: '', state: 'idle' }).ok, false);

v = R.validateAction({ type: 'setVariable', name: 'score', value: { a: 1, b: [2] } });
assert.strictEqual(v.ok, true);
assert.deepEqual(v.action.value, { a: 1, b: [2] });
assert.strictEqual(R.validateAction({ type: 'setvar', name: 'bad name!', value: 1 }).ok, false);
assert.strictEqual(R.validateAction({ type: 'setvar', name: 'x', value: undefined }).ok, false);
assert.strictEqual(R.validateAction({ type: 'setvar', name: 'x', value: 0 }).action.value, 0);

const val = R.validateActions([
  { type: 'stop' },
  { type: 'eval', target: 'x' },
  { type: 'goto', target: 'hit' },
  { type: 'nope' }
]);
assert.strictEqual(val.ok, false);
assert.strictEqual(val.actions.length, 2);
assert.strictEqual(val.errors.length, 2);
assert.deepEqual(val.errors.map(e => e.index), [1, 3]);
assert.strictEqual(R.sanitizeAction({ type: 'eval' }), null);
assert.strictEqual(R.sanitizeActions([{ type: 'stop' }, { type: 'eval' }]).length, 1);

/* ---- Symbol state canonicalisation + legacy direct API ---- */
assert.strictEqual(R.normalizeSymbolState('idle'), 'idle');
assert.strictEqual(R.normalizeSymbolState('play'), 'play');
assert.strictEqual(R.normalizeSymbolState('hover'), 'hover');
assert.strictEqual(R.normalizeSymbolState('down'), 'down');
assert.strictEqual(R.normalizeSymbolState('running', { aliases: true }), 'play');
assert.strictEqual(R.normalizeSymbolState('over', { aliases: true }), 'hover');
assert.strictEqual(R.normalizeSymbolState('running'), '');
assert.strictEqual(R.normalizeSymbolState('running', { allowCustom: true }), 'running');
assert.strictEqual(R.normalizeSymbolState('bogus', { allowCustom: true }), 'bogus');
assert.strictEqual(R.normalizeSymbolState('', { fallback: 'idle' }), 'idle');

const project = {
  library: [
    { id: 'mc1', type: 'movieclip', frames: [{}, {}, {}, {}], fps: 10 },
    { id: 'btn1', type: 'button' }
  ],
  scenes: [
    {
      n: 'Scene A', fps: 10,
      frames: [
        { h: 1, label: 'start', actions: [{ type: 'setvariable', name: 'visited', value: true }] },
        { h: 1, actions: [{ type: 'stop' }] },
        { h: 1, label: 'hit', actions: [{ type: 'goto', target: 'loop' }] },
        { h: 1, label: 'loop', actions: [{ type: 'setvariable', name: 'atLoop', value: 1 }] }
      ]
    },
    { n: 'Scene B', fps: 12, frames: [{ h: 1, label: 'end' }, { h: 1 }] }
  ]
};
const st = R.createRuntimeState(project, 0);
assert.strictEqual(st.version, 2);
assert.strictEqual(st.sceneIdx, 0);
assert.deepEqual(Object.keys(st.labels).sort(), ['hit', 'loop', 'start']);
assert.strictEqual(st.labels.hit, 2);
assert.strictEqual(st.labelsByScene[1].end, 0);
assert.ok(st.symbolStates.mc1 && st.symbolStates.mc1.state === 'idle');
assert.ok(st.symbolStates.btn1);
assert.deepEqual(R.collectLabels(project.scenes[1]), { end: 0 });

// Direct API stays backward-compatible for legacy custom labels.
R.setSymbolState(st, 'hero', 'running');
assert.strictEqual(R.getSymbolState(st, 'hero'), 'running');
R.setSymbolState(st, 'hero', 'over', 3);
assert.strictEqual(R.getSymbolState(st, 'hero'), 'over');
assert.strictEqual(st.symbolStates.hero.frame, 3);
// Action execution canonicalises states.
let ar = R.executeAction({ type: 'setsymbolstate', symbolId: 'mc1', state: 'play', frame: 0 }, { runtime: st, timeline: null });
assert.strictEqual(ar.success, true);
assert.strictEqual(ar.state, 'play');
assert.strictEqual(R.getSymbolState(st, 'mc1'), 'play');
ar = R.executeAction({ type: 'setsymbolstate', symbolId: 'mc1', state: 'over' }, { runtime: st, timeline: null });
assert.strictEqual(ar.state, 'hover');
assert.strictEqual(R.getSymbolState(st, 'mc1'), 'hover');

// advanceSymbols only advances 'play' states and wraps modulo frame count.
R.setSymbolState(st, 'mc1', 'play', 0);
let changed = R.advanceSymbols(st, 150, { rate: 1 }); // 0.15s * 10fps = 1.5 frames
assert.strictEqual(changed.length, 1);
assert.ok(Math.abs(st.symbolStates.mc1.frame - 1.5) < 1e-9, 'play frame advanced to 1.5, got ' + st.symbolStates.mc1.frame);
changed = R.advanceSymbols(st, 1000, { rate: 1 }); // +10 frames mod 4 = +2 => 3.5
assert.ok(Math.abs(st.symbolStates.mc1.frame - 3.5) < 1e-9, 'play frame wrapped to 3.5, got ' + st.symbolStates.mc1.frame);
R.setSymbolState(st, 'mc1', 'hover', 1);
assert.deepEqual(R.advanceSymbols(st, 500), []);
assert.strictEqual(st.symbolStates.mc1.frame, 1);

/* ---- Frame action helpers ---- */
const scene = { n: 'S', frames: [{ h: 1, c: [] }, { h: 1, c: [] }] };
assert.deepEqual(R.getFrameActions(scene, 0), []);
let addRes = R.tryAddActionToFrame(scene, 0, { type: 'eval', target: 'x' });
assert.strictEqual(addRes.ok, false);
assert.strictEqual(R.getFrameActions(scene, 0).length, 0);
addRes = R.tryAddActionToFrame(scene, 0, { type: 'stop' });
assert.strictEqual(addRes.ok, true);
assert.strictEqual(addRes.index, 0);
assert.strictEqual(R.addActionToFrame(scene, 0, { type: 'goto', target: 1 })[1].target, 1);
assert.strictEqual(R.addActionToFrame(scene, 0, { type: 'eval', target: 'x' }).length, 2);
assert.strictEqual(R.getFrameActions(scene, 0).length, 2);
R.removeActionFromFrame(scene, 0, 0);
assert.strictEqual(R.getFrameActions(scene, 0)[0].type, 'goto');
const setRes = R.setFrameActions(scene, 1, [{ type: 'play' }, { type: 'eval' }]);
assert.strictEqual(setRes.ok, false);
assert.strictEqual(R.getFrameActions(scene, 1).length, 1);
assert.strictEqual(R.getFrameActions(scene, 1)[0].type, 'play');

/* ---- Player model: labels, frame actions, tick ---- */
let player = R.createPlayer(project, { loop: true });
assert.deepEqual(player.labels(), { start: 0, hit: 2, loop: 3 });
assert.strictEqual(player.seekLabel('hit'), 2);
assert.strictEqual(player.runtime.currentFrame, 2);
assert.strictEqual(player.seekLabel('missing'), null);
assert.strictEqual(player.seek('loop'), 3);
assert.strictEqual(player.seek(99), 3);
assert.strictEqual(player.seek(-5), 0);
assert.strictEqual(player.seek('2'), 2);
assert.strictEqual(player.frameCount(), 4);

player.seek(0);
let fr = player.runFrameActions();
assert.strictEqual(fr.skipped, false);
assert.strictEqual(fr.results.length, 1);
assert.strictEqual(fr.results[0].success, true);
assert.strictEqual(player.runtime.variables.visited, true);
fr = player.runFrameActions();
assert.strictEqual(fr.skipped, true);
fr = player.runFrameActions(0, { force: true });
assert.strictEqual(fr.skipped, false);
assert.strictEqual(fr.results.length, 1);

player.seek(2);
fr = player.runFrameActions();
assert.strictEqual(fr.results[0].type, 'goto');
assert.strictEqual(fr.jumped, true);
assert.strictEqual(player.runtime.currentFrame, 3);
// Jump target frame actions execute on entry, and goto cycles are depth-bounded.
assert.strictEqual(fr.results[1].type, 'setvariable');
assert.strictEqual(player.runtime.variables.atLoop, 1);
const loopPlayer = R.createPlayer({ scenes: [{ n: 'L', fps: 12, frames: [
  { h: 1, actions: [{ type: 'goto', target: 1 }, { type: 'setvariable', name: 'b', value: 1 }] },
  { h: 1, actions: [{ type: 'goto', target: 0 }, { type: 'setvariable', name: 'a', value: 1 }] }
] }] }, { loop: true });
const loopRes = loopPlayer.runFrameActions(0);
assert.strictEqual(loopRes.results.length, 18);
assert.ok(loopRes.results.every(r => r.success));

player.seek(1);
player.play();
fr = player.runFrameActions();
assert.strictEqual(fr.stopped, true);
assert.strictEqual(player.runtime.isPlaying, false);

// tick: hold frame timing, stop action, no re-fire while stopped.
player.seek(0);
player.play();
let t1 = player.tick(50); // half a frame at 10fps
assert.strictEqual(player.runtime.currentFrame, 0);
assert.strictEqual(t1.events.length, 0);
let t2 = player.tick(60); // crosses one frame -> frame 1 stop action
assert.strictEqual(player.runtime.currentFrame, 1);
assert.strictEqual(player.runtime.isPlaying, false);
assert.ok(t2.events.some(e => e.type === 'frame' && e.frame === 1));
assert.ok(t2.events.some(e => e.type === 'action' && e.stopped));
let t3 = player.tick(500);
assert.strictEqual(t3.events.length, 0);
assert.strictEqual(player.runtime.currentFrame, 1);

// loop wrap runs label/named actions again.
player.seek('loop'); // frame 3
player.play();
// Reset once-per-frame key so frame 3 action runs if tick wraps? Frame 3 currently current; frame action at frame 3 only runs when entering.
const loopTick = player.tick(100); // wraps 3 -> 0, runs start action
assert.strictEqual(player.runtime.currentFrame, 0);
assert.ok(loopTick.events.some(e => e.type === 'loop'));
assert.ok(loopTick.events.some(e => e.type === 'frame' && e.frame === 0));
assert.strictEqual(player.runtime.variables.visited, true);

// loop:false ends at last frame.
let playerEnd = R.createPlayer(project, { loop: false });
playerEnd.seek(3);
playerEnd.play();
const endTick = playerEnd.tick(100);
assert.ok(endTick.events.some(e => e.type === 'end'));
assert.strictEqual(playerEnd.runtime.isPlaying, false);
assert.strictEqual(playerEnd.runtime.currentFrame, 3);

// speed multiplies tick rate.
let pSpeed = R.createPlayer({ scenes: [{ n: 'S', fps: 10, frames: [{ h: 1, c: [] }, { h: 1, c: [] }, { h: 1, c: [] }] }] }, { loop: true });
pSpeed.seek(0);
pSpeed.runtime.speed = 2;
pSpeed.play();
pSpeed.tick(50); // 1000/(10*2)=50ms per frame
assert.strictEqual(pSpeed.runtime.currentFrame, 1);
assert.strictEqual(pSpeed.step(1), 2);
assert.strictEqual(pSpeed.step(1), 0);
assert.strictEqual(pSpeed.step(-1), 2);

// gotoAndPlay / gotoAndStop / next / prev / triggerAction / scenes.
let pAct = R.createPlayer(project, { loop: true });
let g = pAct.triggerAction({ type: 'gotoandplay', target: 'hit' });
assert.strictEqual(g.success, true);
assert.strictEqual(pAct.runtime.currentFrame, 2);
assert.strictEqual(pAct.runtime.isPlaying, true);
g = pAct.triggerAction({ type: 'gotoAndStop', target: 0 });
assert.strictEqual(g.success, true);
assert.strictEqual(pAct.runtime.currentFrame, 0);
assert.strictEqual(pAct.runtime.isPlaying, false);
pAct.triggerAction({ type: 'nextframe' });
assert.strictEqual(pAct.runtime.currentFrame, 1);
pAct.triggerAction({ type: 'prevframe' });
assert.strictEqual(pAct.runtime.currentFrame, 0);
g = pAct.triggerAction({ type: 'setvar', name: 'flag', value: 'yes' });
assert.strictEqual(g.success, true);
assert.strictEqual(pAct.runtime.variables.flag, 'yes');
g = pAct.triggerAction({ type: 'eval', target: 'x' });
assert.strictEqual(g.success, false);
assert.strictEqual(g.unsafe, true);
g = pAct.triggerAction({ type: 'goto', target: 'no-such-label' });
assert.strictEqual(g.success, false);

pAct.goToScene(1);
assert.strictEqual(pAct.runtime.sceneIdx, 1);
assert.strictEqual(pAct.runtime.currentFrame, 0);
assert.deepEqual(pAct.labels(), { end: 0 });
assert.strictEqual(pAct.seekLabel('end'), 0);
assert.strictEqual(pAct.labels(0).hit, 2);
assert.strictEqual(pAct.getSymbolState('mc1'), 'idle');
pAct.setSymbolState('mc1', 'play', 0);
assert.strictEqual(pAct.getSymbolState('mc1'), 'play');
assert.ok(pAct.snapshot().labelsByScene[0].hit === 2);
assert.ok(Array.isArray(pAct.snapshot().frameActionLog));

/* ---- Schema sanitizes actions (frame + symbol) ---- */
const proj = {
  v: 3, format: 'flipbook',
  scenes: [{
    n: 'Actions', LM: [{ n: 'Layer', v: true, o: 1, type: 'raster', blend: 'source-over' }],
    frames: [
      { h: 1, c: [], actions: [
        { type: 'stop' },
        { type: 'eval', target: 'x' },
        { type: 'goto', target: 2, script: 'bad' },
        { type: 'gotoandplay', target: 'hit' },
        null
      ] },
      { h: 1, c: [] }
    ],
    up: { symbols: [{ id: 's1', type: 'movieclip', actions: [{ type: 'play' }, { type: 'javascript', target: 'x' }] }] }
  }]
};
const prep = Schema.prepare(proj);
assert.strictEqual(prep.ok, true);
const acts = prep.project.scenes[0].frames[0].actions;
assert.strictEqual(acts.length, 2);
assert.strictEqual(acts[0].type, 'stop');
assert.strictEqual(acts[1].type, 'gotoandplay');
assert.strictEqual(prep.project.scenes[0].frames[1].actions.length, 0);
const symActs = prep.project.scenes[0].up.symbols[0].actions;
assert.strictEqual(symActs.length, 1);
assert.strictEqual(symActs[0].type, 'play');

console.log('ALL RUNTIME PLAYER PASS 2 TESTS PASSED');