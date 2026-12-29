'use strict';

// Verifies relative Markdown links resolve to tracked/working files.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const mdFiles = ['README.md', 'CONTRIBUTING.md', 'SECURITY.md'];
const docsDir = path.join(ROOT, 'docs');
if (fs.existsSync(docsDir)) {
  for (const f of fs.readdirSync(docsDir)) {
    if (f.endsWith('.md')) mdFiles.push(path.join('docs', f));
  }
}

const linkRe = /\[[^\]]*\]\(([^)]+)\)/g;
const missing = [];

for (const rel of mdFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const text = fs.readFileSync(full, 'utf8');
  let m;
  while ((m = linkRe.exec(text))) {
    let target = m[1].trim();
    if (!target || /^(https?:|mailto:|#)/i.test(target)) continue;
    target = target.split('#')[0].replace(/^<|>$/g, '');
    try { target = decodeURIComponent(target); } catch (_) {}
    const resolved = path.resolve(path.dirname(full), target);
    if (!fs.existsSync(resolved)) {
      missing.push(`${rel} -> ${m[1]}`);
    }
  }
}

if (missing.length) {
  console.error('Broken relative links:');
  for (const item of missing) console.error('  ' + item);
  process.exit(1);
}
console.log(`Relative Markdown links OK (${mdFiles.length} files checked).`);
