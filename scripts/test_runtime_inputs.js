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

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}

test('baseline legacy pointer event map still works', () => {
  const state = Runtime.createRuntimeState({}, 0);
  const tl = { cur: 0, seek(f) { this.cur = f; } };
  const ctx = { runtime: state, timeline: tl };
  const eventMap = {
    'btn_start:click': { type: 'goto', target: 10 },
    'Space': { type: 'stop' }
  };
  const res = Runtime.handlePointerEvent(eventMap, 'click', 'btn_start', ctx);
  assert.strictEqual(res.handled, true);
  assert.strictEqual(res.result.success, true);
  assert.strictEqual(tl.cur, 10);
  assert.strictEqual(res.event.kind, 'pointer');
  assert.strictEqual(res.event.target, 'btn_start');
  assert.strictEqual(state.inputLog.length, 1);
  assert.strictEqual(state.inputLog[0].actionType, 'goto');
});

test('baseline legacy key event map still works and aliases normalize', () => {
  const state = Runtime.createRuntimeState({}, 0);
  state.isPlaying = true;
  const tl = { cur: 0, seek(f) { this.cur = f; } };
  const ctx = { runtime: state, timeline: tl };
  const res = Runtime.handleKeyEvent({ 'space': { type: 'stop' } }, 'Space', ctx);
  assert.strictEqual(res.handled, true);
  assert.strictEqual(res.result.success, true);
  assert.strictEqual(state.isPlaying, false);
  assert.strictEqual(res.event.key, 'space');
});

test('normalizeKeyName canonicalizes aliases and modifier order', () => {
  assert.strictEqual(Runtime.normalizeKeyName('Space'), 'space');
  assert.strictEqual(Runtime.normalizeKeyName(' '), 'space');
  assert.strictEqual(Runtime.normalizeKeyName('Return'), 'enter');
  assert.strictEqual(Runtime.normalizeKeyName('Esc'), 'escape');
  assert.strictEqual(Runtime.normalizeKeyName('Left'), 'arrowleft');
  assert.strictEqual(Runtime.normalizeKeyName('Shift+Ctrl+K'), 'control+shift+k');
  assert.strictEqual(Runtime.normalizeKeyName('Cmd+Enter'), 'meta+enter');
  assert.strictEqual(Runtime.normalizeKeyName('F5'), 'f5');
  assert.strictEqual(Runtime.normalizeKeyName('not a real key combo'), '');
  assert.strictEqual(Runtime.normalizeKeyName(''), '');
  assert.strictEqual(Runtime.keyComboFromSpec('k', { ctrlKey: true, shiftKey: true }), 'control+shift+k');
});

test('validateInputTrigger accepts valid pointer and key triggers', () => {
  const p = Runtime.validateInputTrigger({
    id: 'start_btn', kind: 'pointer', event: 'click', target: 'btn_start',
    action: { type: 'goto', target: 3 }
  });
  assert.strictEqual(p.ok, true);
  assert.strictEqual(p.trigger.id, 'start_btn');
  assert.strictEqual(p.trigger.kind, 'pointer');
  assert.strictEqual(p.trigger.target, 'btn_start');
  assert.strictEqual(p.trigger.action.type, 'goto');
  assert.strictEqual(p.trigger.action.target, 3);

  const k = Runtime.validateInputTrigger({
    id: 'go key', kind: 'key', event: 'keyup', key: 'Shift + Ctrl + K',
    action: { type: 'setvariable', name: 'pressed', value: true }
  });
  assert.strictEqual(k.ok, true);
  assert.strictEqual(k.trigger.id, 'go_key');
  assert.strictEqual(k.trigger.key, 'control+shift+k');
  assert.strictEqual(k.trigger.event, 'keyup');
  assert.strictEqual(k.trigger.enabled, true);
  assert.strictEqual(k.trigger.action.name, 'pressed');
});

test('validateInputTrigger rejects unsafe fields, types, events, keys and actions', () => {
  const badField = Runtime.validateInputTrigger({ kind: 'pointer', event: 'click', target: 'stage', onclick: 'alert(1)', action: { type: 'play' } });
  assert.strictEqual(badField.ok, false);
  assert.ok(/Unsafe|not allowed/.test(badField.error), badField.error);

  const badListener = Runtime.validateInputTrigger({ kind: 'key', event: 'keydown', key: 'space', listener: 'x', action: { type: 'play' } });
  assert.strictEqual(badListener.ok, false);

  const badType = Runtime.validateInputTrigger({ kind: 'pointer', event: 'click', target: 'stage', action: { type: 'eval', code: '1+1' } });
  assert.strictEqual(badType.ok, false);

  const scriptField = Runtime.validateInputTrigger({ kind: 'key', event: 'keydown', key: 'space', action: { type: 'play', script: 'alert(1)' } });
  assert.strictEqual(scriptField.ok, false);

  const badKind = Runtime.validateInputTrigger({ kind: 'script', event: 'click', target: 'stage', action: { type: 'play' } });
  assert.strictEqual(badKind.ok, false);

  const badEvent = Runtime.validateInputTrigger({ kind: 'pointer', event: 'keydown', target: 'stage', action: { type: 'play' } });
  assert.strictEqual(badEvent.ok, false);

  const badKey = Runtime.validateInputTrigger({ kind: 'key', event: 'keydown', key: 'ctrl+??', action: { type: 'play' } });
  assert.strictEqual(badKey.ok, false);

  const badAction = Runtime.validateInputTrigger({ kind: 'pointer', event: 'click', target: 'stage', action: { type: 'nope' } });
  assert.strictEqual(badAction.ok, false);
});

test('sanitizeInputTriggers filters invalid and duplicate ids, honoring disabled', () => {
  const list = Runtime.sanitizeInputTriggers([
    { id: 'a', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'play' } },
    { id: 'a', kind: 'pointer', event: 'dblclick', target: 'stage', action: { type: 'stop' } },
    { id: 'b', kind: 'key', event: 'keydown', key: 'Space', enabled: false, action: { type: 'pause' } },
    { id: 'c', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'eval', code: 'x' } },
    { id: 'd', kind: 'key', event: 'keydown', key: 'ctrl+??', action: { type: 'play' } },
    { id: 'e', kind: 'pointer', event: 'pointerdown', target: 'btn_x', action: { type: 'gotoandplay', target: 'intro' } }
  ]);
  assert.strictEqual(list.length, 3);
  assert.strictEqual(JSON.stringify(list.map(t => t.id)), JSON.stringify(['a', 'b', 'e']));
  assert.strictEqual(list[1].enabled, false);
  assert.strictEqual(list[1].key, 'space');
});

test('compileInputTriggers separates pointer targets and key event maps', () => {
  const compiled = Runtime.compileInputTriggers([
    { id: 'p1', kind: 'pointer', event: 'click', target: 'btn_start', action: { type: 'goto', target: 2 } },
    { id: 'p2', kind: 'pointer', event: 'dblclick', target: 'stage', action: { type: 'stop' } },
    { id: 'k1', kind: 'key', event: 'keydown', key: 'space', action: { type: 'play' } },
    { id: 'k2', kind: 'key', event: 'keyup', key: 'enter', action: { type: 'stop' } },
    { id: 'k3', kind: 'key', event: 'keydown', key: 'x', enabled: false, action: { type: 'pause' } }
  ]);
  assert.strictEqual(compiled.triggers.length, 5);
  assert.ok(compiled.pointer['btn_start:click']);
  assert.strictEqual(compiled.pointer['btn_start:click'].type, 'goto');
  assert.ok(compiled.pointer['*:dblclick']);
  assert.ok(compiled.keydown['space']);
  assert.ok(compiled.keyup['enter']);
  assert.ok(!compiled.key['x']);
  assert.ok(!compiled.pointer['btn_start:click'] || compiled.pointer['btn_start:click'].type !== 'stop');
});

test('trigger array dispatch handles targeted and wildcard pointer events', () => {
  const triggers = [
    { id: 'p1', kind: 'pointer', event: 'click', target: 'btn_start', action: { type: 'goto', target: 7 } },
    { id: 'p2', kind: 'pointer', event: 'dblclick', target: 'stage', action: { type: 'setvariable', name: 'dbl', value: true } },
    { id: 'p3', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'setvariable', name: 'stageClick', value: true } }
  ];
  const state = Runtime.createRuntimeState({}, 0);
  const tl = { cur: 0, seek(f) { this.cur = f; } };
  const ctx = { runtime: state, timeline: tl };
  const r1 = Runtime.handlePointerEvent(triggers, 'click', 'btn_start', ctx);
  assert.strictEqual(r1.handled, true);
  assert.strictEqual(tl.cur, 7);
  const r2 = Runtime.handlePointerEvent(triggers, 'dblclick', 'stage', ctx);
  assert.strictEqual(r2.handled, true);
  assert.strictEqual(state.variables.dbl, true);
  const r3 = Runtime.handlePointerEvent(triggers, 'pointermove', 'stage', ctx);
  assert.strictEqual(r3.handled, false);
  const r4 = Runtime.handlePointerEvent(triggers, 'click', 'unknown', ctx);
  assert.strictEqual(r4.handled, true);
  assert.strictEqual(state.variables.stageClick, true);
});

test('trigger array dispatch handles keydown/keyup and modifier combos', () => {
  const triggers = [
    { id: 'k1', kind: 'key', event: 'keydown', key: 'space', action: { type: 'setvariable', name: 'spaceDown', value: true } },
    { id: 'k2', kind: 'key', event: 'keyup', key: 'space', action: { type: 'setvariable', name: 'spaceUp', value: true } },
    { id: 'k3', kind: 'key', event: 'keydown', key: 'ctrl+k', action: { type: 'gotoandstop', target: 4 } },
    { id: 'k4', kind: 'key', event: 'keydown', key: 'Enter', action: { type: 'pause' } }
  ];
  const state = Runtime.createRuntimeState({}, 0);
  const tl = { cur: 0, seek(f) { this.cur = f; } };
  const ctx = { runtime: state, timeline: tl };
  const r1 = Runtime.handleKeyEvent(triggers, 'Space', ctx, 'keydown');
  assert.strictEqual(r1.handled, true);
  assert.strictEqual(state.variables.spaceDown, true);
  assert.strictEqual(state.variables.spaceUp, undefined);
  const r2 = Runtime.handleKeyEvent(triggers, 'Space', ctx, 'keyup');
  assert.strictEqual(r2.handled, true);
  assert.strictEqual(state.variables.spaceUp, true);
  assert.strictEqual(r2.event.event, 'keyup');
  const r3 = Runtime.handleKeyEvent(triggers, { key: 'k', ctrlKey: true }, ctx, 'keydown');
  assert.strictEqual(r3.handled, true);
  assert.strictEqual(r3.event.key, 'control+k');
  assert.strictEqual(tl.cur, 4);
  const r4 = Runtime.handleKeyEvent(triggers, 'Enter', ctx, 'keydown');
  assert.strictEqual(r4.handled, true);
  assert.strictEqual(r4.result.type, 'pause');
  const r5 = Runtime.handleKeyEvent(triggers, 'q', ctx, 'keydown');
  assert.strictEqual(r5.handled, false);
});

test('handleInputEvent dispatches generic specs through compiled maps', () => {
  const compiled = Runtime.compileInputTriggers([
    { id: 'p', kind: 'pointer', event: 'pointerdown', target: 'btn', action: { type: 'setvariable', name: 'down', value: true } },
    { id: 'k', kind: 'key', event: 'keydown', key: 'ArrowLeft', action: { type: 'setvariable', name: 'left', value: true } }
  ]);
  const state = Runtime.createRuntimeState({}, 0);
  const ctx = { runtime: state, timeline: { cur: 0, seek() {} } };
  const r1 = Runtime.handleInputEvent(compiled, { kind: 'pointer', event: 'pointerdown', target: 'btn' }, ctx);
  assert.strictEqual(r1.handled, true);
  assert.strictEqual(state.variables.down, true);
  const r2 = Runtime.handleInputEvent(compiled, { kind: 'key', key: 'ArrowLeft', event: 'keydown' }, ctx);
  assert.strictEqual(r2.handled, true);
  assert.strictEqual(state.variables.left, true);
  assert.strictEqual(state.inputLog.length, 2);
});

test('runtime state and API expose scene triggers, dispatch, logs and input events', () => {
  const project = {
    scenes: [
      { frames: [{}, {}], inputs: [{ id: 's0', kind: 'key', event: 'keydown', key: 'space', action: { type: 'setvariable', name: 's0Key', value: true } }] },
      { frames: [{}], inputs: [{ id: 's1', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'setvariable', name: 's1Click', value: true } }] }
    ]
  };
  const state = Runtime.createRuntimeState(project, 0);
  assert.strictEqual(state.inputsByScene.length, 2);
  assert.strictEqual(state.inputsByScene[0][0].key, 'space');
  assert.strictEqual(state.inputs.length, 1);
  const player = Runtime.createPlayer(project, { sceneIdx: 0, loop: false });
  const api = Runtime.createRuntimeAPI(player.runtime, player.timeline);
  assert.strictEqual(api.getInputTriggers()[0].id, 's0');
  assert.strictEqual(api.getInputLog().length, 0);
  const events = [];
  api.on('input', e => events.push(e));
  api.on('action', a => events.push({ action: a.type, success: a.success }));
  const r1 = api.triggerInput({ kind: 'key', event: 'keydown', key: 'Space' });
  assert.strictEqual(r1.handled, true);
  assert.strictEqual(api.getVar('s0Key'), true);
  assert.strictEqual(api.getInputLog().length, 1);
  assert.strictEqual(api.getState().inputLog.length, 1);
  assert.strictEqual(api.getState().inputs[0].id, 's0');
  assert.ok(events.some(e => e.kind === 'key' && e.key === 'space' && e.success === true), JSON.stringify(events));
  assert.ok(events.some(e => e.action === 'setvariable'));
  player.goToScene(1);
  assert.strictEqual(api.getInputTriggers()[0].id, 's1');
  assert.strictEqual(api.triggerInput('key', 'space').handled, false);
  const r2 = api.triggerInput('pointer', 'click', 'stage');
  assert.strictEqual(r2.handled, true);
  assert.strictEqual(api.getVar('s1Click'), true);
  const snap = api.getState();
  assert.ok(snap.inputLog.length >= 2);
  assert.strictEqual(api.help().length, Runtime.RUNTIME_API_DOC.length);
  assert.ok(Runtime.RUNTIME_API_DOC.some(d => d.name === 'triggerInput'));
  assert.ok(Runtime.RUNTIME_API_DOC.some(d => d.name === 'getInputLog'));
  assert.ok(Runtime.RUNTIME_API_DOC.some(d => d.name === 'getInputTriggers'));
});

test('unsafe trigger actions never execute and source avoids eval/new Function', () => {
  const state = Runtime.createRuntimeState({}, 0);
  const ctx = { runtime: state, timeline: { cur: 0, seek() {} } };
  const triggers = [
    { id: 'bad1', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'eval', code: 'globalThis.__PWNED = true' } },
    { id: 'bad2', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'play', script: 'globalThis.__PWNED = true' } }
  ];
  // Sanitization drops invalid; direct legacy map dispatch must still reject at executeAction.
  assert.strictEqual(Runtime.sanitizeInputTriggers(triggers).length, 0);
  const r = Runtime.handlePointerEvent({ '*:click': triggers[0].action }, 'click', 'stage', ctx);
  assert.strictEqual(r.handled, true);
  assert.strictEqual(r.result.success, false);
  assert.strictEqual(sandbox.__PWNED, undefined);
  assert.ok(!/eval\s*\(/.test(runtimeCode), 'runtime code must not call eval');
  assert.ok(!/new\s+Function\s*\(/.test(runtimeCode), 'runtime code must not call new Function');
});

test('legacy pointer map fallback still resolves eventType and target keys', () => {
  const state = Runtime.createRuntimeState({}, 0);
  const ctx = { runtime: state, timeline: { cur: 0, seek() {} } };
  const byTarget = Runtime.handlePointerEvent({ 'btn': { type: 'setvariable', name: 't', value: 1 } }, 'click', 'btn', ctx);
  assert.strictEqual(byTarget.handled, true);
  assert.strictEqual(state.variables.t, 1);
  const byEvent = Runtime.handlePointerEvent({ 'click': { type: 'setvariable', name: 'e', value: 1 } }, 'click', 'other', ctx);
  assert.strictEqual(byEvent.handled, true);
  assert.strictEqual(state.variables.e, 1);
});

console.log('ALL RUNTIME INPUT EVENT TESTS PASSED (' + passed + '/' + passed + ')');
