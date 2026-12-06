const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
let out = '';
const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
let m;
while ((m = re.exec(html)) !== null) {
  try { out += JSON.parse(m[1]); } catch (_) {}
}
const i = out.indexOf('"saisons"');
if (i < 0) { console.log('no saisons'); process.exit(0); }
const start = out.indexOf('[', i);
let depth = 0, inStr = false, esc = false, end = -1;
for (let k = start; k < out.length; k++) {
  const c = out[k];
  if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true;
  else if (c === '[' || c === '{') depth++;
  else if (c === ']' || c === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
}
const list = JSON.parse(out.slice(start, end));
let total = 0;
for (const s of list) {
  const numeric = /^\d+$/.test(String(s.id));
  const count = Number(s.episodesCount) || (Array.isArray(s.episodesName) ? s.episodesName.length : 0);
  if (numeric) total += count;
  console.log(String(s.id).padEnd(6), String(s.name).padEnd(22), 'count', count, numeric ? '' : '(side)');
}
console.log('numeric total', total);
