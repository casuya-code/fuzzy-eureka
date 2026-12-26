const assert = require('assert');
// Load 22-runtime-player.js
const vm = require('vm');
const fs = require('fs');

const code = fs.readFileSync('./js/app/22-runtime-player.js', 'utf8');
const sandbox = { window: {}, console };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const Runtime = sandbox.window.AvaRuntimePlayer;
assert.ok(Runtime, 'AvaRuntimePlayer must exist');

const state = Runtime.createRuntimeState({}, 0);
assert.strictEqual(state.sceneIdx, 0);
assert.strictEqual(state.isPlaying, false);

const timelineMock = {
  cur: 0,
  seek(f) { this.cur = f; },
  seekLabel(lbl) { this.cur = lbl === 'start' ? 0 : 10; },
  play() { state.isPlaying = true; },
  pause() { state.isPlaying = false; }
};

const resGoto = Runtime.executeAction({ type: 'goto', target: 5 }, { runtime: state, timeline: timelineMock });
assert.strictEqual(resGoto.success, true);
assert.strictEqual(timelineMock.cur, 5);

const resPlay = Runtime.executeAction({ type: 'play' }, { runtime: state, timeline: timelineMock });
assert.strictEqual(resPlay.success, true);
assert.strictEqual(state.isPlaying, true);

const resStop = Runtime.executeAction({ type: 'stop' }, { runtime: state, timeline: timelineMock });
assert.strictEqual(resStop.success, true);
assert.strictEqual(state.isPlaying, false);

const resLabel = Runtime.executeAction({ type: 'label', target: 'action_hit' }, { runtime: state, timeline: timelineMock });
assert.strictEqual(resLabel.success, true);
assert.strictEqual(timelineMock.cur, 10);

Runtime.setSymbolState(state, 'sym_hero', 'hover', 3);
assert.strictEqual(Runtime.getSymbolState(state, 'sym_hero'), 'hover');

console.log('ALL RUNTIME PLAYER TESTS PASSED (10/10)');
