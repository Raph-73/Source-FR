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

(async () => {
  for (const [slug, n] of [['blue-box', 1], ['blue-box', 2], ['les-carnets-de-lapothicaire', 3], ['the-detective-is-already-dead', 2]]) {
    const url = 'https://www.mugiwara-no-streaming.com/catalogue/' + slug + '/episodes/saison' + n;
    const r = await get(url);
    fs.writeFileSync('season-' + slug + '-' + n + '.html', r.text);
    const flo = flightText(r.text);
    const a = JSON.parse(jsonAfter(flo, '"anime":'));
    const eo = a.EPISODES_OPTIONS || {};
    console.log('\n=== ' + slug + ' saison' + n);
    console.log(' EPISODES_OPTIONS keys', Object.keys(eo).join(','), 'names', (eo.names || []).length,
      'nonNull', (eo.names || []).filter((x) => x != null).length,
      'sample', JSON.stringify((eo.names || []).slice(0, 3)));
    console.log(' lectureLen', (eo.lecture || '').length, 'lectureHead', String(eo.lecture || '').slice(0, 80));
    console.log(' numerotationContinue', eo.numerotationContinue);
    const seasons = (a.saisons || []);
    for (const s of seasons) {
      const lang = s.lang || {};
      const rows = Object.keys(lang).map((k) => k + ':' + (Array.isArray(lang[k]) ? lang[k].map((rr) => (Array.isArray(rr) ? rr.length : '?')).join('/') : '?'));
      console.log('  season', s.id, 'keys', Object.keys(s).join('/'), 'langs', rows.join(' '), 'prev', s.prevision);
    }
    const html = r.text;
    const texts = html.match(/(?:Épisode|Episode)\s*\d+/g) || [];
    console.log(' rendered episode labels', texts.length, texts.slice(0, 6).join(' | '));
  }
})();
