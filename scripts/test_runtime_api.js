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

// Test preloader
async function runTests() {
  const proj = { scenes: [{ props: ['prop1.png'] }], library: [{ id: 'sym1' }] };
  let progressCalled = false;
  const res = await Runtime.preloadProjectAssets(proj, (p, cur, tot) => {
    progressCalled = true;
    assert.ok(p >= 0 && p <= 1);
  });
  assert.strictEqual(res.success, true);
  assert.strictEqual(progressCalled, true);

  // Test components
  const btn = Runtime.Components.createButton('b1', 'Click Me', { type: 'stop' });
  assert.strictEqual(btn.id, 'b1');
  assert.strictEqual(btn.label, 'Click Me');
  assert.strictEqual(btn.action.type, 'stop');

  const sld = Runtime.Components.createSlider('s1', 0, 10, 5);
  assert.strictEqual(sld.value, 5);
  assert.strictEqual(sld.max, 10);

  const drg = Runtime.Components.createDraggable('d1', 100, 200);
  assert.strictEqual(drg.x, 100);
  assert.strictEqual(drg.y, 200);

  // Test Runtime JS API
  const state = Runtime.createRuntimeState({}, 0);
  const timelineCtrl = {
    cur: 0,
    seek(f) { this.cur = f; },
    play() { state.isPlaying = true; },
    pause() { state.isPlaying = false; },
    current() { return this.cur; }
  };
  const api = Runtime.createRuntimeAPI(state, timelineCtrl);

  api.setVar('score', 42);
  assert.strictEqual(api.getVar('score'), 42);

  api.play();
  assert.strictEqual(state.isPlaying, true);

  api.goto(15);
  assert.strictEqual(api.getFrame(), 15);

  api.stop();
  assert.strictEqual(state.isPlaying, false);

  api.setSymbolState('hero', 'running');
  assert.strictEqual(api.getSymbolState('hero'), 'running');

  console.log('ALL RUNTIME API & COMPONENT TESTS PASSED (12/12)');
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
