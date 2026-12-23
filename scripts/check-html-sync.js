const fs = require('fs');
const crypto = require('crypto');

const left = 'index.html';
const right = 'Flipbook Studio.html';

const hash = file => crypto
  .createHash('sha256')
  .update(fs.readFileSync(file))
  .digest('hex');

if (!fs.existsSync(left) || !fs.existsSync(right)) {
  console.error('Both HTML entry files must exist.');
  process.exit(1);
}

if (hash(left) !== hash(right)) {
  console.error('index.html and Flipbook Studio.html have diverged.');
  console.error('Update both files or copy index.html to Flipbook Studio.html.');
  process.exit(1);
}

const html = fs.readFileSync(left, 'utf8');
const seen = new Map();
const dups = [];
for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
  const count = (seen.get(m[1]) || 0) + 1;
  seen.set(m[1], count);
  if (count === 2) dups.push(m[1]);
}
if (dups.length) {
  console.error('Duplicate HTML ids found: ' + dups.join(', '));
  process.exit(1);
}

console.log('HTML entry files are synchronized.');
