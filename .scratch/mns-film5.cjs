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
  for (const url of [
    'https://www.mugiwara-no-streaming.com/catalogue/5-centimeters-per-second/films',
    'https://www.mugiwara-no-streaming.com/catalogue/5-centimeters-per-second/films/5-centimeters-per-second'
  ]) {
    const r = await get(url);
    const name = url.split('/catalogue/')[1].replace(/\//g, '_');
    fs.writeFileSync('film-' + name + '.html', r.text);
    console.log('\n=== ' + url + ' HTTP ' + r.status + ' (' + r.text.length + 'b)');
    if (r.status !== 200) continue;
    const flo = flightText(r.text);
    console.log('  flight length', flo.length);
    const markers = ['"animeServer":', '"filmServer":', '"film":', '"anime":'];
    for (const m of markers) {
      const raw = jsonAfter(flo, m);
      if (!raw) continue;
      try {
        const o = JSON.parse(raw);
        console.log('  marker', m, 'keys', Object.keys(o).join(','));
        console.log('   sample', JSON.stringify(o).slice(0, 900));
      } catch (e) {
        console.log('  marker', m, 'parse ERR', e.message);
      }
    }
    const embed = r.text.match(/https?:\/\/[^\s"'<>]*(?:embed|player|lecteur|voe|sibnet|sendvid|ansembed|voembed|uqload)[^\s"'<>]*/gi) || [];
    console.log('  embed-like urls', Array.from(new Set(embed)).slice(0, 8));
  }
})();
