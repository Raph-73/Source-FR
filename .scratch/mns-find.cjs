const fs = require('fs');
function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) {
    try { out += JSON.parse(m[1]); } catch (_) { /* ignore */ }
  }
  return out;
}
const file = process.argv[2];
const keys = process.argv.slice(3);
const t = flightText(fs.readFileSync(file, 'utf8'));
console.log('len', t.length);
for (const k of keys) {
  let i = -1, n = 0;
  while ((i = t.indexOf(k, i + 1)) !== -1 && n++ < 3) {
    console.log('==' + k, i);
    console.log(t.slice(Math.max(0, i - 250), i + 350).replace(/\s+/g, ' '));
  }
  if (n === 0) console.log('== ' + k + ' none');
}
