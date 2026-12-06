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
const t = flightText(fs.readFileSync(file, 'utf8'));
console.log('len', t.length);
for (const k of ['animeServer', '"saisons"', 'affiche', 'EPISODES_OPTIONS', 'synopsis', 'anime']) {
  const i = t.indexOf(k);
  console.log('==', k, i);
  if (i >= 0) console.log(t.slice(Math.max(0, i - 200), i + 400).replace(/\s+/g, ' '));
}
