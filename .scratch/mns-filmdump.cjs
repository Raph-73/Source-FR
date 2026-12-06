const fs = require('node:fs');
const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
function flightText(html) {
  let m, out = '';
  while ((m = re.exec(html)) !== null) { try { out += JSON.parse(m[1]); } catch (_) {} }
  return out;
}
function jsonAfter(text, marker) {
  const i = text.indexOf(marker);
  if (i < 0) return null;
  const start = text.indexOf('{', i + marker.length);
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return text.slice(start, k + 1); }
  }
  return null;
}
const h = fs.readFileSync('film-5-centimeters-per-second_films_5-centimeters-per-second.html', 'utf8');
const flo = flightText(h);
for (const marker of ['"animeServer":', '"anime":', '"film":']) {
  const raw = jsonAfter(flo, marker);
  if (!raw) { console.log('no', marker); continue; }
  console.log('\nmarker', marker, 'rawlen', raw.length);
  let o;
  try { o = JSON.parse(raw); } catch (e) { console.log(' parse err', e.message, raw.slice(0, 300)); continue; }
  console.log(' top keys', Object.keys(o).join(','));
  if (o.options) console.log(' option keys', Object.keys(o.options).join(','));
  if (o.options && o.options.FILM_OPTIONS) {
    const fo = o.options.FILM_OPTIONS;
    console.log(' FILM keys', Object.keys(fo).join(','));
    console.log(' names', JSON.stringify(fo.names));
    for (const k of Object.keys(fo.lang || {})) {
      console.log('  lang', k, 'rows', fo.lang[k].length, JSON.stringify(fo.lang[k]));
    }
  }
  console.log(' anime/slug fields', o.slug, o.anime, o.film, o.name);
}
