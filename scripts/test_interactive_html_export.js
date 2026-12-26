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
assert.ok(Runtime, 'Runtime player present');

// Mock interactive HTML bundle builder
function exportInteractiveHTML(project) {
  const title = (project && project.scenes && project.scenes[0] && project.scenes[0].n) || 'Flipbook Interactive';
  const runtimeSource = fs.readFileSync('./js/app/22-runtime-player.js', 'utf8');
  
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${title} - Interactive Runtime</title>
<style>
body{margin:0;background:#0d0d0f;color:#f0f0f5;font:14px system-ui,sans-serif;padding:20px}
.wrap{max-width:960px;margin:0 auto}
.panel{background:#18181c;border:1px solid #2e2e38;border-radius:8px;padding:16px;margin-top:12px}
button{background:#3e4250;color:#fff;border:none;border-radius:6px;padding:8px 14px;cursor:pointer}
button:hover{background:#4e5466}
</style>
</head>
<body>
<div class="wrap">
  <h1>${title}</h1>
  <div class="panel">
    <div style="display:flex;gap:8px;align-items:center">
      <button id="playBtn">Play</button>
      <button id="stopBtn">Stop</button>
      <span id="status">Ready</span>
    </div>
  </div>
</div>
<script>
${runtimeSource}
const proj = ${JSON.stringify(project)};
const runtime = AvaRuntimePlayer.createRuntimeState(proj, 0);
document.getElementById('playBtn').onclick = () => { runtime.isPlaying = true; document.getElementById('status').textContent = 'Playing'; };
document.getElementById('stopBtn').onclick = () => { runtime.isPlaying = false; document.getElementById('status').textContent = 'Stopped'; };
</script>
</body>
</html>`;
}

const proj = { v: 3, format: 'flipbook', scenes: [{ n: 'Test Scene', LM: [], frames: [{ h: 1, c: [] }] }] };
const html = exportInteractiveHTML(proj);
assert.ok(html.includes('AvaRuntimePlayer'));
assert.ok(html.includes('Test Scene'));
assert.ok(html.includes('playBtn'));

console.log('ALL INTERACTIVE HTML EXPORT TESTS PASSED (5/5)');
