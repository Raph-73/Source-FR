const fs = require('node:fs');
const file = process.argv[2];
const needle = process.argv[3];
const before = Number(process.argv[4] || 300);
const after = Number(process.argv[5] || 900);
const h = fs.readFileSync(file, 'utf8');
let idx = 0, n = 0;
while (idx < h.length && n < 8) {
  const at = h.indexOf(needle, idx);
  if (at === -1) break;
  console.log('--- @' + at);
  console.log(h.slice(Math.max(0, at - before), at + after).replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
  idx = at + needle.length;
  n++;
}
