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
  for (const slug of ['one-piece', 'detective-conan', 'dragon-ball-z', 'naruto']) {
    const r = await get('https://www.mugiwara-no-streaming.com/catalogue/' + slug);
    console.log('\n===', slug, 'HTTP', r.status, 'len', r.text.length);
    if (r.status !== 200) continue;
    const anime = JSON.parse(jsonAfter(flightText(r.text), '"anime":'));
    const fo = anime.options.FILM_OPTIONS;
    console.log(' films', fo && fo.names ? fo.names.length : 0);
    const links = [];
    const re = /<a title="([^"]*)"[^>]*href="\/catalogue\/[^"]*\/films\/([^"]*)"/g;
    let m;
    while ((m = re.exec(r.text)) !== null) links.push([m[1], m[2]]);
    console.log(' links', links.length, links.slice(0, 6));
    if (links.length > 1) {
      const r2 = await get('https://www.mugiwara-no-streaming.com/catalogue/' + slug + '/films/' + links[1][1]);
      const srv = JSON.parse(jsonAfter(flightText(r2.text), '"animeServer":'));
      const lf = srv.options.FILM_OPTIONS;
      console.log(' page2 film', links[1], 'names', lf.names.length, 'langkeys', Object.keys(lf.lang || {}));
      for (const k of Object.keys(lf.lang || {})) console.log('  ', k, JSON.stringify(lf.lang[k]));
    }
  }
})();
