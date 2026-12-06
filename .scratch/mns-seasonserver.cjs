const fs = require('node:fs');
const https = require('node:https');

const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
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

const PAGES = [
  ['les-carnets-de-lapothicaire', 3],
  ['blue-box', 2],
  ['the-detective-is-already-dead', 2],
  ['blue-box', 1]
];

(async () => {
  for (const [slug, n] of PAGES) {
    const url = 'https://www.mugiwara-no-streaming.com/catalogue/' + slug + '/episodes/saison' + n;
    const r = await get(url);
    fs.writeFileSync('season-' + slug + '-' + n + '.html', r.text);
    console.log('\n=== ' + slug + ' saison' + n + ' HTTP ' + r.status + ' (' + r.text.length + 'b)');
    if (r.status !== 200) continue;
    const flo = flightText(r.text);
    for (const marker of ['"animeServer":', '"anime":']) {
      const raw = jsonAfter(flo, marker);
      if (!raw) { console.log('  no', marker); continue; }
      const o = JSON.parse(raw);
      console.log('  marker', marker, 'top keys', Object.keys(o).join(','));
      const seasons = o.options && o.options.saisons;
      if (Array.isArray(seasons)) {
        for (const s of seasons) {
          const lang = s.lang || {};
          const rows = Object.keys(lang).map((k) => k + ':' + (Array.isArray(lang[k]) ? lang[k].map((r) => (Array.isArray(r) ? r.length : '?')).join('/') : '?'));
          console.log('   season id=' + JSON.stringify(s.id), 'name=' + JSON.stringify(s.name),
            'count=' + s.episodesCount, 'names=' + ((s.episodesName || []).length),
            'keys=' + Object.keys(s).join('/'), 'langs=' + rows.join(' '));
        }
      }
      if (o.episodesName) console.log('   episodesName', o.episodesName.length);
      if (o.EPISODES_OPTIONS) console.log('   EPISODES_OPTIONS', Object.keys(o.EPISODES_OPTIONS).join(','), (o.EPISODES_OPTIONS.names || []).length);
    }
  }
})();
