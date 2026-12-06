const https = require('node:https');
const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  Accept: 'text/html', Referer: 'https://www.mugiwara-no-streaming.com/'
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
  for (const slug of ['la-14eme-cible', 'le-gratte-ciel-infernal']) {
    const r = await get('https://www.mugiwara-no-streaming.com/catalogue/detective-conan/films/' + slug);
    const srv = JSON.parse(jsonAfter(flightText(r.text), '"animeServer":'));
    const fo = srv.options.FILM_OPTIONS;
    console.log('\n=== detective-conan /', slug, 'names', fo.names.length);
    fo.names.slice(0, 4).forEach((n, i) => console.log('  name', i, JSON.stringify(n)));
    for (const k of Object.keys(fo.lang || {})) {
      console.log(' lang', k, 'rows', fo.lang[k].length);
      fo.lang[k].forEach((row, ri) => console.log('   row', ri, 'len', row.length, JSON.stringify(row.slice(0, 3))));
    }
    const m = r.text.match(/filmIndex[^,}]{0,40}/g);
    console.log(' filmIndex mentions', m ? m.slice(0, 5) : 'none');
    const fi = r.text.match(/"film":"?[^",}]*/g);
    console.log(' film field', fi ? fi.slice(0, 5) : 'none');
  }
})();
