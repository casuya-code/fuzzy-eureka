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

console.log('HTML entry files are synchronized.');
