const assert = require('assert');
const vm = require('vm');
const fs = require('fs');

const runtimeCode = fs.readFileSync('./js/app/22-runtime-player.js', 'utf8');

const sandbox = {};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
sandbox.console = console;

vm.createContext(sandbox);
vm.runInContext(runtimeCode, sandbox);

const Runtime = sandbox.AvaRuntimePlayer;
assert.ok(Runtime, 'Runtime player present');

const state = Runtime.createRuntimeState({}, 0);
const timelineCtrl = {
  cur: 0,
  seek(f) { this.cur = f; }
};
const context = { runtime: state, timeline: timelineCtrl };

// Test pointer event mapping
const eventMap = {
  'btn_start:click': { type: 'goto', target: 10 },
  'Space': { type: 'stop' }
};

const resPtr = Runtime.handlePointerEvent(eventMap, 'click', 'btn_start', context);
assert.strictEqual(resPtr.handled, true);
assert.strictEqual(resPtr.result.success, true);
assert.strictEqual(timelineCtrl.cur, 10);

// Test key event mapping
const keyMap = {
  'space': { type: 'stop' }
};

const resKey = Runtime.handleKeyEvent(keyMap, 'Space', context);
assert.strictEqual(resKey.handled, true);
assert.strictEqual(resKey.result.success, true);
assert.strictEqual(state.isPlaying, false);

console.log('ALL RUNTIME INPUT EVENT TESTS PASSED (6/6)');
