const fs = require('fs');

function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) {
    try { out += JSON.parse(m[1]); } catch (_) { /* ignore */ }
  }
  return out;
}

function extractJsonAfter(text, marker) {
  const i = text.indexOf(marker);
  if (i < 0) return null;
  const start = text.indexOf('{', i + marker.length);
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return text.slice(start, k + 1); }
  }
  return null;
}

const html = fs.readFileSync(process.argv[2], 'utf8');
const text = flightText(html);
console.log('flight length', text.length);
const raw = extractJsonAfter(text, '"animeServer":');
if (!raw) { console.log('no animeServer'); process.exit(0); }
const obj = JSON.parse(raw);
console.log('keys', Object.keys(obj));
console.log('anime', obj.anime, '| slug', obj.slug, '| aliases', JSON.stringify(obj.aliases));
console.log('options keys', Object.keys(obj.options || {}));
const o = obj.options || {};
console.log('logo', o.logo, '| affiche', o.affiche, '| banner', o.banner, '| wallpaper', o.wallpaper);
console.log('saisons', (o.saisons || []).map((s) => ({
  id: s.id, name: s.name, image: s.image,
  langKeys: Object.keys(s.lang || {}),
  counts: Object.fromEntries(Object.entries(s.lang || {}).map(([k, v]) => [k, v.map((row) => row.length)]))
})));
const first = o.saisons && o.saisons[0];
if (first) console.log('first saison sample', JSON.stringify(first).slice(0, 700));
const rest = { ...obj };
delete rest.options;
console.log('rest', JSON.stringify(rest).slice(0, 1500));
