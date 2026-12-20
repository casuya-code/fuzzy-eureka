const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const roots = ['js', 'api', 'scripts'];
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js')) files.push(full);
  }
}

for (const root of roots) if (fs.existsSync(root)) walk(root);

for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  } catch (err) {
    process.exit(1);
  }
}

console.log(`JavaScript syntax OK (${files.length} files).`);
