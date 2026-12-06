const fs = require('node:fs');
const https = require('node:https');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = {
  'User-Agent': UA,
  Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9',
  Referer: 'https://www.mugiwara-no-streaming.com/'
};

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: H }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    }).on('error', reject);
  });
}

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

const SLUGS = ['5-centimeters-per-second', 'les-carnets-de-lapothicaire', 'blue-box', 'the-detective-is-already-dead'];

(async () => {
  for (const slug of SLUGS) {
    const url = 'https://www.mugiwara-no-streaming.com/catalogue/' + slug;
    const r = await get(url);
    fs.writeFileSync(slug + '.html', r.text);
    console.log('\n=== ' + slug + ' HTTP ' + r.status + ' (' + r.text.length + 'b)');
    if (r.status !== 200) continue;
    const flo = flightText(r.text);
    const raw = jsonAfter(flo, '"anime":');
    if (!raw) { console.log('  no anime marker'); continue; }
    const anime = JSON.parse(raw);
    const o = anime.options || {};
    console.log('  anime', anime.anime, '| type', anime.type, '| disponibles', JSON.stringify(anime.disponibles));
    console.log('  option keys', Object.keys(o).join(','));
    console.log('  saisons', (o.saisons || []).length);
    for (const s of o.saisons || []) {
      const names = Array.isArray(s.episodesName) ? s.episodesName : [];
      const lang = s.lang || {};
      const langs = Object.keys(lang).map((k) => k + ':' + (Array.isArray(lang[k]) ? lang[k].length : '?'));
      console.log('   - id=' + JSON.stringify(s.id), 'name=' + JSON.stringify(s.name),
        'count=' + s.episodesCount, 'names=' + names.length,
        'keys=' + Object.keys(s).join('/'),
        'langs=' + langs.join(' '));
      if (names.length) console.log('     names[0..2]', JSON.stringify(names.slice(0, 3)));
    }
    const opts = o.EPISODES_OPTIONS || {};
    console.log('  EPISODES_OPTIONS keys', Object.keys(opts).join(','));
    for (const k of Object.keys(opts)) {
      const v = opts[k];
      console.log('   ', k, Array.isArray(v) ? 'array ' + v.length : typeof v, Array.isArray(v) && v.length ? JSON.stringify(v.slice(0, 2)) : '');
    }
    if (anime.films || o.films) console.log('  films', JSON.stringify(anime.films || o.films));
  }
})();
