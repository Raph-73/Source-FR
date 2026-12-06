const fs = require('node:fs');
const file = process.argv[2];
const needle = process.argv[3];
const before = Number(process.argv[4] || 300);
const after = Number(process.argv[5] || 1200);
let h = fs.readFileSync(file, 'utf8').replace(/\\"/g, '"').replace(/\\\\/g, '\\').replace(/\\n/g, '\n');
let idx = 0, n = 0;
while (idx < h.length && n < 5) {
  const at = h.indexOf(needle, idx);
  if (at === -1) break;
  console.log('--- @' + at);
  console.log(h.slice(Math.max(0, at - before), at + after));
  idx = at + needle.length;
  n++;
}
