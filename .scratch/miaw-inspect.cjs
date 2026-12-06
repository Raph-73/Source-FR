const fs = require('node:fs');
const file = process.argv[2];
const h = fs.readFileSync(file, 'utf8');
const words = process.argv.slice(3);
for (const w of words) {
  console.log('### ' + w);
  const seen = new Set();
  let idx = 0;
  while (idx < h.length && seen.size < 12) {
    const at = h.indexOf(w, idx);
    if (at === -1) break;
    const s = h.slice(Math.max(0, at - 120), at + 220).replace(/\s+/g, ' ');
    seen.add(s);
    idx = at + w.length;
  }
  console.log([...seen].join('\n---\n'));
}
