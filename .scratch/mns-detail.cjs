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
const obj = JSON.parse(extractJsonAfter(flightText(html), '"animeServer":'));
const o = obj.options || {};
for (const s of o.saisons || []) {
  console.log('saison', s.id, s.name, 'image', s.image, 'episodesCount', s.episodesCount,
    'langs', Object.keys(s.lang || {}),
    Object.fromEntries(Object.entries(s.lang || {}).map(([k, rows]) => [k, rows.map((r) => r.length)])));
}
const names = o.EPISODES_OPTIONS && o.EPISODES_OPTIONS.names;
console.log('names type', Array.isArray(names) ? 'array' : typeof names, Array.isArray(names) ? names.length : '');
console.log('names sample', JSON.stringify((names || []).slice(0, 3)));
const nonNull = (names || []).map((n, i) => [i, n]).filter((x) => x[1]);
console.log('names non-null', nonNull.length, 'first', JSON.stringify(nonNull.slice(0, 3)), 'last', JSON.stringify(nonNull.slice(-2)));
console.log('horsSeries', JSON.stringify(o.EPISODES_OPTIONS && o.EPISODES_OPTIONS.horsSeries).slice(0, 500));
console.log('lecture', JSON.stringify(o.EPISODES_OPTIONS && o.EPISODES_OPTIONS.lecture).slice(0, 500));
console.log('EPISODES_OPTIONS keys', Object.keys(o.EPISODES_OPTIONS || {}));
console.log('kai', JSON.stringify(o.kai).slice(0, 200));
console.log('films', JSON.stringify(o.FILM_OPTIONS || o.FILM_OPTIONS === null ? o.FILM_OPTIONS : null).slice(0, 500));
console.log('first player urls', JSON.stringify(Object.fromEntries(Object.entries((o.saisons || []).find((s) => s.lang && Object.keys(s.lang).length)?.lang || {}).map(([k, rows]) => [k, rows.map((r) => r[0])]))).slice(0, 600));
