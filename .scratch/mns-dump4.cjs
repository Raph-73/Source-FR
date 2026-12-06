const fs = require('node:fs');

function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) {
    try { out += JSON.parse(m[1]); } catch (_) {}
  }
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

const targets = {
  '5-centimeters-per-second': 'film',
  'les-carnets-de-lapothicaire': 's3',
  'blue-box': 's2',
  'the-detective-is-already-dead': 's2'
};

for (const [slug, what] of Object.entries(targets)) {
  const anime = JSON.parse(jsonAfter(flightText(fs.readFileSync(slug + '.html', 'utf8')), '"anime":'));
  const o = anime.options || {};
  console.log('\n=== ' + slug + ' (' + what + ')');
  if (what === 'film') {
    console.log('FILM_OPTIONS', JSON.stringify(o.FILM_OPTIONS, null, 2).slice(0, 4000));
    console.log('top-level other keys', Object.keys(anime).filter((k) => !['options'].includes(k)).join(','));
  } else {
    const idx = what === 's3' ? 2 : 1;
    console.log(JSON.stringify((o.saisons || [])[idx], null, 2).slice(0, 4000));
  }
}
