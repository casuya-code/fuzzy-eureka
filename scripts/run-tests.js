'use strict';

// Runs every Node regression test in scripts/test_*.js and exits non-zero on failure.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const scriptsDir = __dirname;
const tests = fs.readdirSync(scriptsDir)
  .filter((f) => /^test_.*\.js$/.test(f))
  .sort();

let failed = 0;
for (const file of tests) {
  const res = spawnSync(process.execPath, [path.join(scriptsDir, file)], {
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    failed++;
    console.error(`FAILED: scripts/${file}`);
  }
}

console.log(`\nNode tests: ${tests.length - failed}/${tests.length} passed.`);
if (!tests.length || failed) process.exit(1);
