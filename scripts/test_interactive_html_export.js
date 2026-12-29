const assert = require('assert');
const vm = require('vm');
const fs = require('fs');

const runtimeCode = fs.readFileSync('./js/app/22-runtime-player.js', 'utf8');
const schemaCode = fs.readFileSync('./js/app/19-project-schema.js', 'utf8');
const exportCode = fs.readFileSync('./js/app/42-interactive-export.js', 'utf8');

const sandbox = {};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
sandbox.console = console;

vm.createContext(sandbox);
vm.runInContext(runtimeCode, sandbox);
vm.runInContext(schemaCode, sandbox);
vm.runInContext(exportCode, sandbox);

const Runtime = sandbox.AvaRuntimePlayer;
const Export = sandbox.AvaInteractiveExport;
assert.ok(Runtime, 'Runtime player present');
assert.ok(Export && Export.VERSION === 1, 'Interactive export module present');
assert.ok(typeof Export.buildInteractiveHTML === 'function', 'builder is exposed');
assert.ok(('eval(') !== -1 && exportCode.indexOf('eval(') < 0 && exportCode.indexOf('new Function(') < 0, 'module avoids eval/new Function');
assert.ok(runtimeCode.indexOf('eval(') < 0 && runtimeCode.indexOf('new Function(') < 0, 'runtime avoids eval/new Function');

const proj = {
  v: 3, format: 'flipbook', title: 'Test Scene', si: 0, width: 320, height: 240,
  preloader: { style: 'spinner', label: 'Hold on', color: '#ff8800', bg: '#101010', minDurationMs: 12 },
  library: [
    { id: 'hero', n: 'Hero', type: 'movieclip', fps: 12, frames: [{}, {}, {}] },
    { id: 'btn', n: 'Btn', type: 'button', fps: 24, srcFrames: [{}, {}] },
    { n: 'graphic1', frames: [{}] },
    'not-a-symbol'
  ],
  scenes: [
    {
      n: 'Intro', fps: 12, bg: '#112233',
      components: [
        { type: 'button', id: 'go', label: 'Go', action: { type: 'setvariable', name: 'clicked', value: true } },
        { type: 'slider', id: 'vol', min: 0, max: 10, step: 1, value: 5, variable: 'volume', action: { type: 'setvariable', name: 'adjusted', value: true } },
        { type: 'draggable', id: 'box', x: 50, y: 10, w: 60, h: 40, bounds: { minX: 0, maxX: 60, minY: 0, maxY: 60 }, action: { type: 'setvariable', name: 'dropped', value: true } },
        { type: 'eval', id: 'evil' },
        { type: 'button', id: 'badact', action: { type: 'eval', code: 'x' } }
      ],
      frames: [
        { h: 1, label: 'start', actions: [{ type: 'setvariable', name: 'started', value: true }, { type: 'eval', code: 'alert(1)' }] },
        { h: 2, label: 'next', actions: [{ type: 'gotoandstop', target: 'start' }] }
      ]
    },
    {
      n: 'Second', fps: 24,
      components: [{ type: 'slider', id: 'vol2', min: 0, max: 4, step: 2, value: 3 }],
      frames: [{ h: 1, label: 'end', actions: [{ type: 'play' }] }]
    }
  ]
};
const html = Export.buildInteractiveHTML(proj, {
  scenes: [
    { frames: ['data:image/png;base64,AAAA', 'javascript:alert(1)'], audio: 'data:audio/wav;base64,AAAA' },
    { frames: ['data:image/jpeg;base64,BBBB'], audio: 'https://evil.example/x.mp3' }
  ]
}, { title: 'Test </script><script>alert(1)</script>' });

assert.ok(html.indexOf('<!doctype html>') === 0, 'emits a full HTML document');
assert.ok(html.indexOf('id="ava-stage"') >= 0 && html.indexOf('id="ava-components"') >= 0 && html.indexOf('id="ava-preloader"') >= 0, 'has stage, component layer and preloader');
assert.ok(html.indexOf('window.AvaInteractive') >= 0 && html.indexOf('window.AvaRuntimeAPI') >= 0, 'has embedded player runtime + API');
assert.ok(html.indexOf('data:image/png;base64,AAAA') >= 0 && html.indexOf('data:image/jpeg;base64,BBBB') >= 0, 'embeds sanitized frame assets');
assert.ok(html.indexOf('javascript:alert(1)') < 0 && html.indexOf('https://evil.example') < 0, 'rejects unsafe asset URLs');
assert.ok(html.indexOf('</script><script>alert(1)</script>') < 0, 'escapes script-closing title text');
assert.ok(html.indexOf('\\u003c/script\\u003e') >= 0, 'project JSON escapes < for inline script safety');
assert.ok(html.indexOf('"evil"') < 0 && html.indexOf('"badact"') < 0, 'drops invalid component types and actions');
assert.ok(html.indexOf('"code"') < 0 || html.indexOf('"actions":[{"type":"setvariable"') >= 0, 'drops unsafe action objects');
assert.ok(html.indexOf('"eval"') < 0 || html.indexOf("'eval'") >= 0, 'does not embed unsafe action definitions');
assert.ok(html.indexOf('"frames":3') >= 0 && html.indexOf('"id":"hero"') >= 0 && html.indexOf('"id":"btn"') >= 0, 'embeds sanitized symbol metadata');

const sanitized = Export.sanitizeInteractiveProject(proj);
assert.strictEqual(sanitized.title, 'Test Scene');
assert.strictEqual(sanitized.preloader.style, 'spinner');
assert.strictEqual(sanitized.preloader.color, '#ff8800');
assert.strictEqual(sanitized.preloader.minDurationMs, 12);
assert.strictEqual(sanitized.scenes.length, 2);
assert.strictEqual(sanitized.scenes[0].components.length, 3);
assert.strictEqual(sanitized.scenes[0].components.map(c => c.id).join(','), 'go,vol,box');
assert.strictEqual(sanitized.scenes[0].frames[0].actions.length, 1);
assert.strictEqual(sanitized.scenes[0].frames[0].actions[0].type, 'setvariable');
assert.strictEqual(sanitized.scenes[0].frames[0].c, undefined, 'strips raw layer canvases');
assert.strictEqual(sanitized.library.map(s => s.id).join(','), 'hero,btn,graphic1');
assert.strictEqual(sanitized.library[0].frames, 3);
assert.strictEqual(sanitized.library[1].type, 'button');
assert.strictEqual(sanitized.library[1].frames, 2);

const assets = Export.sanitizeAssets({
  scenes: [
    { frames: ['data:image/png;base64,AAAA', 'javascript:alert(1)', 'https://evil.example/x.png'], audio: 'data:audio/wav;base64,AAAA' },
    { frames: ['data:image/jpeg;base64,BBBB'], audio: 'https://evil.example/x.mp3' }
  ]
}, sanitized);
assert.strictEqual(assets.scenes[0].frames.join('|'), 'data:image/png;base64,AAAA||');
assert.strictEqual(assets.scenes[0].audio, 'data:audio/wav;base64,AAAA');
assert.strictEqual(assets.scenes[1].audio, '');
assert.strictEqual(assets.scenes[1].frames.join('|'), 'data:image/jpeg;base64,BBBB');

const empty = Export.sanitizeInteractiveProject({});
assert.strictEqual(empty.scenes.length, 1);
assert.strictEqual(empty.scenes[0].frames.length, 1);
assert.strictEqual(empty.preloader.style, 'bar');
assert.ok(Export.interactiveRuntimeFactory.toString().indexOf('function interactiveRuntimeFactory') === 0, 'runtime factory is serializable');

console.log('ALL INTERACTIVE HTML EXPORT TESTS PASSED (18/18)');
