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

const t = flightText(fs.readFileSync(process.argv[2], 'utf8'));
const o = JSON.parse(extractJsonAfter(t, process.argv[3] || '"anime":'));
console.log('top keys', Object.keys(o));
console.log('option keys', Object.keys(o.options || {}));
console.log('opt values', JSON.stringify({
  kai: o.options && o.options.kai, logo: o.options && o.options.logo,
  affiche: o.options && o.options.affiche, affiche2: o.options && o.options.affiche2,
  wallpaper: o.options && o.options.wallpaper, banner: o.options && o.options.banner,
  lecture: o.options && o.options.lecture
}));
console.log('meta', JSON.stringify({
  category: o.category, themes: o.themes, type: o.type, airing: o.airing, adult: o.adult,
  tmdb_id: o.tmdb_id, disponibles: o.disponibles, note: o.note, rating: o.rating,
  annee: o.annee, date: o.date, studio: o.studio, origines: o.origines, statut: o.statut
}));
console.log('saisons', JSON.stringify((o.options && o.options.saisons || []).map((s) => ({
  id: s.id, name: s.name, image: s.image, count: s.episodesCount,
  noName: s.noName, names: (s.episodesName || []).length
}))));
