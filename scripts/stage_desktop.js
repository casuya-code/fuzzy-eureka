/* Stage the offline web app into desktop/electron/web for the optional Electron shell.
   Copies only what the app needs at runtime (no tests, docs, .git or node_modules). */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'desktop', 'electron', 'web');
const ITEMS = ['index.html', 'manifest.webmanifest', 'sw.js', 'favicon.svg', 'favicon.ico', 'assets', 'css', 'js'];

function copyRecursive(src, dest) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    if (path.basename(src) === 'node_modules' || path.basename(src) === '__pycache__') return;
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      if (name.endsWith('.map') || name.startsWith('.')) continue;
      copyRecursive(path.join(src, name), path.join(dest, name));
    }
  } else if (st.isFile()) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
let count = 0;
for (const item of ITEMS) {
  const src = path.join(ROOT, item);
  if (!fs.existsSync(src)) continue;
  copyRecursive(src, path.join(OUT, item));
}
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p);
    else count++;
  }
})(OUT);
console.log('Staged offline web app into ' + path.relative(ROOT, OUT) + ' (' + count + ' files).');
