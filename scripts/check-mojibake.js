'use strict';

// Scans text files for common UTF-8 mojibake sequences and replacement chars.
// Excludes third-party vendor code and this helper's fixture list.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const EXTS = new Set(['.md', '.html', '.css', '.js', '.json', '.py', '.txt', '.yml', '.yaml']);
const SKIP_DIRS = new Set(['.git', 'node_modules', 'coverage', 'dist', 'build', '.vercel']);
const SKIP_FILES = new Set(['scripts/find_mojibake.py', 'js/vendor-opentype.js']);
const BAD = [/\u00e2\u20ac/, /\u00c3./, /\u00c2./, /\ufffd/];

const hits = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(ROOT, full).split(path.sep).join('/');
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || rel.startsWith('js/vendor')) continue;
      walk(full);
    } else if (EXTS.has(path.extname(entry.name)) && !SKIP_FILES.has(rel)) {
      scan(full, rel);
    }
  }
}

function scan(full, rel) {
  const text = fs.readFileSync(full, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const re of BAD) {
      if (re.test(line)) {
        hits.push(`${rel}:${i + 1}`);
        break;
      }
    }
  });
}

walk(ROOT);

if (hits.length) {
  console.error(`Mojibake / replacement characters found in ${hits.length} line(s):`);
  for (const h of hits.slice(0, 50)) console.error('  ' + h);
  process.exit(1);
}
console.log('Text encoding check OK (no mojibake found).');
