const assert = require('assert');
const vm = require('vm');
const fs = require('fs');

const runtimeCode = fs.readFileSync('./js/app/22-runtime-player.js', 'utf8');
const schemaCode = fs.readFileSync('./js/app/19-project-schema.js', 'utf8');

const sandbox = {};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
sandbox.console = console;

vm.createContext(sandbox);
vm.runInContext(runtimeCode, sandbox);
vm.runInContext(schemaCode, sandbox);

const Runtime = sandbox.AvaRuntimePlayer;
const Schema = sandbox.AvaProjectSchema;

assert.ok(Runtime, 'Runtime player present');
assert.ok(Schema, 'Project schema present');

const scene = {
  n: 'Scene 1',
  LM: [{ n: 'Layer 1', v: true, o: 1, type: 'raster', blend: 'source-over' }],
  frames: [{ h: 1, c: [] }, { h: 1, c: [] }]
};

const actions = Runtime.getFrameActions(scene, 0);
assert.strictEqual(actions.length, 0);

Runtime.addActionToFrame(scene, 0, { type: 'goto', target: 5 });
Runtime.addActionToFrame(scene, 0, { type: 'stop' });

const updated = Runtime.getFrameActions(scene, 0);
assert.strictEqual(updated.length, 2);
assert.strictEqual(updated[0].type, 'goto');
assert.strictEqual(updated[1].type, 'stop');

Runtime.removeActionFromFrame(scene, 0, 1);
assert.strictEqual(Runtime.getFrameActions(scene, 0).length, 1);

// Test schema validation/migration preserves actions
const proj = {
  v: 3,
  format: 'flipbook',
  scenes: [scene]
};

const validated = Schema.prepare(proj);
assert.strictEqual(validated.ok, true);
assert.strictEqual(validated.project.scenes[0].frames[0].actions.length, 1);

console.log('ALL ACTION EDITOR & SCHEMA TESTS PASSED (10/10)');
