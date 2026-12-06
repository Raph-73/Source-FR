const fs = require('fs');
function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) { try { out += JSON.parse(m[1]); } catch (_) {} }
  return out;
}
function jsonAfter(t, mark) {
  const i = t.indexOf(mark); if (i < 0) return null;
  const s = t.indexOf('{', i + mark.length); if (s < 0) return null;
  let d = 0, st = false, es = false;
  for (let k = s; k < t.length; k++) {
    const c = t[k];
    if (st) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') st = false; continue; }
    if (c === '"') st = true; else if (c === '{') d++; else if (c === '}') { d--; if (d === 0) return t.slice(s, k + 1); }
  }
  return null;
}
const html = fs.readFileSync(process.argv[2], 'utf8');
const o = JSON.parse(jsonAfter(flightText(html), '"anime":'));
console.log('keys', Object.keys(o));
console.log('options keys', Object.keys(o.options || {}));
for (const k of Object.keys(o.options || {})) {
  const v = o.options[k];
  const s = JSON.stringify(v);
  if (k !== 'saisons' && k !== 'EPISODES_OPTIONS') console.log(k, '=', s && s.slice(0, 1200));
}
console.log('saisons', JSON.stringify(o.options.saisons));
console.log('EPISODES_OPTIONS', JSON.stringify(o.options.EPISODES_OPTIONS).slice(0, 800));
