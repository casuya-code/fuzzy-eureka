const assert = require('assert');
const fs = require('fs');

const source = fs.readFileSync('./js/app/47-plugin-registry.js', 'utf8');
assert.ok(!/\beval\s*\(/.test(source), 'plugin registry must not call eval()');
assert.ok(!/new\s+Function\s*\(/.test(source), 'plugin registry must not construct Function()');

const P = require('../js/app/47-plugin-registry.js');
assert.ok(P && P.createRegistry, 'pure module exports createRegistry');
assert.strictEqual(P.VERSION, 1);
assert.strictEqual(P.MACRO_FORMAT, 'flipbook-macro');
assert.strictEqual(P.PLUGIN_FORMAT, 'flipbook-plugin');

let passed = 0;
function ok(name) { passed++; console.log('  ok ' + passed + ' - ' + name); }

(async function () {
  /* ---- macro validation / serialization ---- */
  const badUnsafe = P.normalizeMacro({ steps: [{ action: 'command', command: 'studio.flash', args: { code: 'alert(1)' } }] });
  assert.strictEqual(badUnsafe.ok, false);
  assert.ok(/unsafe/i.test(badUnsafe.error));
  ok('rejects code fields in macro args');

  const badAction = P.normalizeMacro({ steps: [{ action: 'eval', command: 'x' }] });
  assert.strictEqual(badAction.ok, false);
  ok('rejects unsupported macro step actions');

  const badWait = P.normalizeMacro({ steps: [{ action: 'wait', ms: 999999 }] });
  assert.strictEqual(badWait.ok, true);
  assert.strictEqual(badWait.macro.steps[0].ms, 10000);
  ok('clamps wait steps');

  const nestedBad = P.normalizeMacro(JSON.stringify({ format: 'other', steps: [{ action: 'wait', ms: 1 }] }));
  assert.strictEqual(nestedBad.ok, false);
  ok('rejects unknown macro format');

  const legacy = P.normalizeMacro({ actions: [{ action: 'studio.flash', payload: { message: 'legacy' } }] });
  assert.strictEqual(legacy.ok, true);
  assert.deepStrictEqual(legacy.macro.steps[0], { action: 'command', command: 'studio.flash', args: { message: 'legacy' } });
  ok('accepts legacy AvaMacroSuite {action,payload} actions');

  const serialized = P.serializeMacro({ name: 'demo', steps: [{ action: 'command', command: 'studio.flash', args: { message: 'hi' } }] });
  const roundTrip = P.parseMacro(serialized);
  assert.strictEqual(roundTrip.ok, true);
  assert.strictEqual(roundTrip.macro.name, 'demo');
  assert.strictEqual(roundTrip.macro.steps.length, 1);
  ok('serialize/parse macro round-trip');

  const tooMany = P.normalizeMacro({ steps: Array.from({ length: 201 }, () => ({ action: 'wait', ms: 1 })) });
  assert.strictEqual(tooMany.ok, false);
  ok('caps macro step count');

  const deepRepeat = P.normalizeMacro({ steps: [{ action: 'repeat', count: 50, steps: [{ action: 'repeat', count: 50, steps: [{ action: 'repeat', count: 2, steps: [{ action: 'wait', ms: 1 }] }] }] }] });
  assert.strictEqual(deepRepeat.ok, false);
  ok('caps repeat nesting');

  /* ---- command registry ---- */
  const events = [];
  const reg = P.createRegistry();
  reg.on('ava:command-registered', (d) => events.push(['reg', d.id]));
  reg.on('ava:command-unregistered', (d) => events.push(['unreg', d.id]));
  reg.on('ava:macro-run-end', (d) => events.push(['macro', d.name, d.ok]));

  const r1 = reg.registerCommand('test.add', {
    title: 'Add numbers', category: 'math', description: 'Adds a and b',
    params: [
      { name: 'a', type: 'number', required: true, min: 0, max: 100 },
      { name: 'b', type: 'number', default: 2 },
      { name: 'mode', type: 'enum', values: ['sum', 'diff'], default: 'sum' }
    ],
    aliases: ['t.add'],
    handler: (args) => args.mode === 'sum' ? args.a + args.b : args.a - args.b
  });
  assert.strictEqual(r1.ok, true);
  assert.ok(reg.hasCommand('test.add') && reg.hasCommand('t.add'));
  assert.strictEqual(reg.resolveCommandId('t.add'), 'test.add');
  assert.strictEqual(reg.resolveCommandId('missing'), '');
  const dup = reg.registerCommand('test.add', { handler: () => 1 });
  assert.strictEqual(dup.ok, false);
  assert.ok(/already registered/i.test(dup.error));
  ok('register command, aliases, duplicate rejection');

  const d1 = reg.dispatch('t.add', { a: '4', b: 3 });
  assert.deepStrictEqual(d1, { ok: true, id: 'test.add', result: 7 });
  const d2 = reg.dispatch('test.add', { a: 9, b: 4, mode: 'diff' });
  assert.strictEqual(d2.result, 5);
  const dMissingArg = reg.dispatch('test.add', {});
  assert.strictEqual(dMissingArg.ok, false);
  assert.ok(/required argument/i.test(dMissingArg.error));
  const dOutOfRange = reg.dispatch('test.add', { a: 101 });
  assert.strictEqual(dOutOfRange.ok, false);
  assert.ok(/>=|<=/.test(dOutOfRange.error));
  const dBadEnum = reg.dispatch('test.add', { a: 1, mode: 'bad' });
  assert.strictEqual(dBadEnum.ok, false);
  const dUnknown = reg.dispatch('nope.nope', {});
  assert.strictEqual(dUnknown.ok, false);
  const dDry = reg.dispatch('test.add', { a: 3 }, { dryRun: true });
  assert.strictEqual(dDry.ok, true);
  assert.strictEqual(dDry.dryRun, true);
  assert.strictEqual(dDry.result, undefined);
  ok('dispatch validates/coerces/defaults args and supports dryRun');

  reg.registerCommand('test.throw', { handler: () => { throw new Error('boom'); } });
  assert.strictEqual(reg.dispatch('test.throw', {}).ok, false);
  assert.ok(/boom/.test(reg.dispatch('test.throw', {}).error));
  ok('handler exceptions return structured errors');

  const unsafeCmd = reg.registerCommand('test.bad', { handler: 'alert(1)' });
  assert.strictEqual(unsafeCmd.ok, false);
  const badId = reg.registerCommand('bad id!', { handler: () => true });
  assert.strictEqual(badId.ok, false);
  const badAlias = reg.registerCommand('test.alias', { handler: () => 1, aliases: ['test.add'] });
  assert.strictEqual(badAlias.ok, false);
  ok('rejects bad ids, non-function handlers and alias conflicts');

  reg.registerCommand('test.json', {
    params: [{ name: 'data', type: 'json', required: true }],
    handler: (args) => args.data
  });
  const jres = reg.dispatch('test.json', { data: { nested: [1, 2], ok: true } });
  assert.strictEqual(jres.ok, true);
  const jbad = reg.dispatch('test.json', { data: { nested: () => 1 } });
  assert.strictEqual(jbad.ok, false);
  ok('JSON params must be plain JSON data');

  const asyncReg = reg.registerCommand('test.async', { handler: async (a) => a.x * 2, params: [{ name: 'x', type: 'number', default: 5 }] });
  assert.strictEqual(asyncReg.ok, true);
  const ares = await reg.dispatch('test.async', {});
  assert.strictEqual(ares.ok, true);
  assert.strictEqual(ares.result, 10);
  ok('async handlers resolve');

  const listed = reg.listCommands({ category: 'math' });
  assert.strictEqual(listed.length, 1);
  assert.strictEqual(listed[0].id, 'test.add');
  assert.strictEqual(listed[0].params.length, 3);
  assert.ok(events.some((e) => e[0] === 'reg' && e[1] === 'test.add'));
  ok('listCommands filters and emits registration event');

  assert.strictEqual(reg.unregisterCommand('test.add'), true);
  assert.strictEqual(reg.hasCommand('test.add'), false);
  assert.strictEqual(reg.hasCommand('t.add'), false);
  assert.strictEqual(reg.unregisterCommand('missing'), false);
  ok('unregister removes command and aliases');

  /* ---- macros and runner ---- */
  const calls = [];
  const mreg = P.createRegistry();
  mreg.registerCommand('m.push', {
    params: [{ name: 'v', type: 'string', required: true }],
    handler: (a) => { calls.push(a.v); return a.v; }
  });
  mreg.registerCommand('m.nested', {
    params: [{ name: 'who', type: 'string', default: 'world' }],
    macro: [{ action: 'command', command: 'm.push', args: { v: 'hi {{who}}' } }]
  });

  const m1 = mreg.registerMacro('macro.one', {
    description: 'repeat and nested',
    steps: [
      { action: 'command', command: 'm.push', args: { v: 'a' } },
      { action: 'repeat', count: 2, steps: [{ action: 'command', command: 'm.push', args: { v: 'r' } }] },
      { action: 'command', command: 'm.nested', args: { who: 'bob' } }
    ]
  });
  assert.strictEqual(m1.ok, true);
  const mlist = mreg.listMacros();
  assert.strictEqual(mlist.length, 1);
  assert.strictEqual(mlist[0].name, 'macro.one');

  const dry = await mreg.runMacro('macro.one', { dryRun: true });
  assert.strictEqual(dry.ok, true);
  assert.strictEqual(calls.length, 0);
  assert.strictEqual(dry.skipped, 0);
  ok('dry-run macro validates without side effects');

  const run = await mreg.runMacro('macro.one');
  assert.strictEqual(run.ok, true);
  assert.ok(run.ran >= 4);
  assert.deepStrictEqual(calls, ['a', 'r', 'r', 'hi bob']);
  ok('macro runner executes command, repeat and nested macro commands');

  const badMacroRun = await mreg.runMacro({ steps: [{ action: 'command', command: 'missing.cmd', args: {} }] });
  assert.strictEqual(badMacroRun.ok, false);
  assert.ok(badMacroRun.errors.length >= 1);
  ok('macro errors report structured failures');

  const unknownMacro = await mreg.runMacro('does.not.exist');
  assert.strictEqual(unknownMacro.ok, false);
  ok('unknown macro returns failure');

  const dupMacro = mreg.registerMacro('macro.one', { steps: [{ action: 'command', command: 'm.push', args: { v: 'x' } }] });
  assert.strictEqual(dupMacro.ok, false);
  assert.strictEqual(mreg.registerMacro('macro.one', { steps: [{ action: 'command', command: 'm.push', args: { v: 'x' } }] }, { override: true }).ok, true);
  assert.strictEqual(mreg.unregisterMacro('macro.one'), true);
  assert.strictEqual(mreg.unregisterMacro('macro.one'), false);
  ok('macro duplicate/override/unregister');

  /* ---- component presets ---- */
  const preg = P.createRegistry();
  assert.strictEqual(P.registerBuiltinPresets(preg).every((r) => r.ok), true);
  assert.ok(preg.listComponentPresets({ source: 'builtin' }).length === P.BUILTIN_PRESETS.length);
  const inst = preg.instantiateComponent('button.play', { label: 'Go', id: 'go_btn' });
  assert.strictEqual(inst.ok, true);
  assert.strictEqual(inst.component.label, 'Go');
  assert.strictEqual(inst.component.id, 'go_btn');
  assert.strictEqual(inst.component.type, 'button');
  const autoId = preg.instantiateComponent('slider.value');
  assert.strictEqual(autoId.ok, true);
  assert.ok(autoId.component.id && autoId.component.type === 'slider');
  const badPreset = preg.instantiateComponent('nope');
  assert.strictEqual(badPreset.ok, false);
  ok('built-in reusable component presets instantiate');

  const added = [];
  const env = {
    addComponent: (c) => { added.push(c); return { ok: true, component: c, index: added.length - 1 }; },
    uniqueComponentId: (base) => base + '_u1',
    flash: (m) => ({ flashed: m }),
    click: (id) => ({ clicked: id })
  };
  const builtinRes = P.registerBuiltinCommands(preg, env);
  assert.ok(builtinRes.length > 10 && builtinRes.every((r) => r.ok));
  const addRes = preg.dispatch('components.addPreset', { preset: 'button.play' });
  assert.strictEqual(addRes.ok, true);
  assert.strictEqual(added.length, 1);
  assert.strictEqual(added[0].id, 'btn_play_u1');
  assert.strictEqual(preg.dispatch('studio.flash', { message: 'hey' }).result.message, 'hey');
  assert.strictEqual(preg.dispatch('studio.playPause', {}).result.clicked.clicked, 'pl');
  const badComponent = preg.dispatch('components.add', { component: { id: 'x', type: 'button', onclick: 'alert(1)' } });
  assert.strictEqual(badComponent.ok, false);
  ok('built-in commands drive safe studio/component actions');

  /* ---- plugin manifests ---- */
  const before = preg.getStats();
  const sample = {
    format: P.PLUGIN_FORMAT, formatVersion: 1, id: 'demo.pack', name: 'Demo Pack', version: '2.1.0',
    description: 'Test plugin', author: 'Tester',
    commands: [
      {
        id: 'greetFlash', title: 'Greet flash', category: 'demo',
        params: [{ name: 'who', type: 'string', default: 'Ada' }],
        macro: [{ action: 'command', command: 'studio.flash', args: { message: 'hello {{who}}' } }]
      }
    ],
    macros: [
      { name: 'demo.flashTwice', steps: [
        { action: 'command', command: 'studio.flash', args: { message: 'one' } },
        { action: 'repeat', count: 2, steps: [{ action: 'command', command: 'demo.pack.greetFlash', args: {} }] }
      ] }
    ],
    componentPresets: [
      { id: 'button.shout', title: 'Shout button', component: { id: 'btn_shout', type: 'button', label: 'Shout', action: { type: 'play' } } }
    ]
  };
  const pr = preg.importPluginJSON(JSON.stringify(sample));
  assert.strictEqual(pr.ok, true, pr.error);
  assert.ok(pr.commands.includes('demo.pack.greetFlash'));
  assert.ok(preg.hasCommand('demo.pack.greetFlash'));
  assert.ok(preg.getMacro('demo.flashTwice'));
  assert.ok(preg.getComponentPreset('button.shout'));
  assert.strictEqual(preg.listPlugins().length, 1);
  const exported = preg.exportPlugin('demo.pack');
  assert.strictEqual(exported.id, 'demo.pack');
  assert.strictEqual(exported.commands[0].id, 'demo.pack.greetFlash');
  assert.strictEqual(exported.macros[0].name, 'demo.flashTwice');
  assert.strictEqual(exported.componentPresets[0].id, 'button.shout');
  assert.strictEqual(preg.listPlugins()[0].name, 'Demo Pack');
  ok('plugin manifest registers namespaced commands, macros and presets');

  const cmdRes = await preg.dispatch('demo.pack.greetFlash', { who: 'Grace' });
  assert.strictEqual(cmdRes.ok, true, cmdRes.error);
  const macroRes = await preg.runMacro('demo.flashTwice');
  assert.strictEqual(macroRes.ok, true, macroRes.error);
  const customInst = preg.instantiateComponent('button.shout');
  assert.strictEqual(customInst.ok, true);
  assert.strictEqual(customInst.component.label, 'Shout');
  ok('plugin commands/macro/preset execute');

  const dupPlugin = preg.registerPlugin(sample);
  assert.strictEqual(dupPlugin.ok, false);
  const unsafePlugin = preg.registerPlugin({ id: 'evil.pack', commands: [{ id: 'x', macro: [{ action: 'command', command: 'studio.flash', args: { code: 'x' } }] }] });
  assert.strictEqual(unsafePlugin.ok, false);
  assert.ok(!preg.hasCommand('evil.pack.x'));
  const partialPlugin = {
    id: 'bad.rollback',
    commands: [{ id: 'okcmd', macro: [{ action: 'command', command: 'studio.flash', args: { message: 'ok' } }] }],
    componentPresets: [{ id: 'button.bad', component: { id: 'bad', type: 'button', onclick: 'x' } }]
  };
  const partialRes = preg.registerPlugin(partialPlugin);
  assert.strictEqual(partialRes.ok, false);
  assert.ok(!preg.hasCommand('bad.rollback.okcmd'), 'failed plugin registration rolls back prior commands');
  assert.ok(!preg.listPlugins().some((p) => p.id === 'bad.rollback'), 'failed plugin not listed');
  ok('plugin duplicate/unsafe/failed registrations reject with rollback');

  assert.strictEqual(preg.unregisterPlugin('demo.pack'), true);
  assert.ok(!preg.hasCommand('demo.pack.greetFlash'));
  assert.strictEqual(preg.getMacro('demo.flashTwice'), null);
  assert.strictEqual(preg.getComponentPreset('button.shout'), null);
  assert.strictEqual(preg.unregisterPlugin('demo.pack'), false);
  ok('unregisterPlugin removes owned commands, macros and presets');

  /* ---- plugin handlers are runtime-only, not persisted ---- */
  const hreg = P.createRegistry();
  const savedStates = [];
  let fnCalls = 0;
  hreg.registerPlugin({
    id: 'fn.pack', name: 'Function pack',
    commands: [{ id: 'run', handler: (a) => { fnCalls++; return { x: a.x }; }, params: [{ name: 'x', type: 'number', default: 1 }] }]
  });
  assert.strictEqual(hreg.dispatch('fn.pack.run', { x: 4 }).result.x, 4);
  assert.strictEqual(fnCalls, 1);
  assert.strictEqual(hreg.exportPlugin('fn.pack').commands.length, 0, 'function handlers are not serialized into plugin exports');
  ok('runtime function plugin commands work but are not exported as code');

  /* ---- persistence / state load ---- */
  const store = { data: null };
  const storage = {
    load: () => store.data,
    save: (state) => { store.data = JSON.parse(JSON.stringify(state)); savedStates.push(state); }
  };
  const sreg = P.createRegistry({ storage });
  sreg.registerMacro('saved.macro', [{ action: 'command', command: 'studio.flash', args: { message: 'saved' } }]);
  sreg.registerComponentPreset('saved.btn', { title: 'Saved', component: { id: 'saved_btn', type: 'button', label: 'Saved' } });
  assert.ok(store.data && store.data.format === P.STATE_FORMAT);
  const sreg2 = P.createRegistry({ storage });
  assert.ok(sreg2.getMacro('saved.macro'));
  assert.ok(sreg2.getComponentPreset('saved.btn'));
  ok('JSON macros/presets persist through storage adapter and reload');

  /* ---- stats ---- */
  const stats = preg.getStats();
  assert.ok(stats.commands >= 1);
  assert.ok(stats.registered >= 1 && stats.unregistered >= 1);
  assert.ok(stats.dispatched >= 1 && stats.errors >= 1);
  ok('stats track registry activity');

  console.log('\n' + passed + ' plugin registry assertions passed.');
})().catch((err) => { console.error(err); process.exit(1); });
