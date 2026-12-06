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
const html = fs.readFileSync('mns-onepiece.html', 'utf8');
const o = JSON.parse(jsonAfter(flightText(html), '"anime":'));
console.log(o.options.saisons.map((s) => ({ id: s.id, name: s.name, count: s.episodesCount, noName: s.noName, names: (s.episodesName || []).length })));
console.log('global names', o.options.EPISODES_OPTIONS.names.length);
