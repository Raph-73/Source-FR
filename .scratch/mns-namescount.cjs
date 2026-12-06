const https = require('node:https');

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36' } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    }).on('error', reject);
  });
}

function flightText(html) {
  let out = '';
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m;
  while ((m = re.exec(html)) !== null) { try { out += JSON.parse(m[1]); } catch (_) {} }
  return out;
}

function jsonAfter(text, marker) {
  const i = text.indexOf(marker);
  if (i < 0) return null;
  const start = text.indexOf('{', i + marker.length);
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
  for (const slug of ['light-blue', 'blue-box', 'les-carnets-de-lapothicaire', 'the-detective-is-already-dead', '5-centimeters-per-second']) {
    const r = await get('https://www.mugiwara-no-streaming.com/catalogue/' + slug);
    if (r.status !== 200) { console.log(slug, 'HTTP', r.status); continue; }
    const raw = jsonAfter(flightText(r.text), '"anime":');
    const a = raw ? JSON.parse(raw) : null;
    const names = (a && a.options && a.options.EPISODES_OPTIONS && a.options.EPISODES_OPTIONS.names) || [];
    let maxIndex = 0;
    for (const n of names) { const v = Number(n && n.index); if (v > maxIndex) maxIndex = v; }
    const seasons = (a && a.options && a.options.saisons) || [];
    console.log(slug, 'names=' + names.length, 'maxIndex=' + maxIndex,
      'seasonCounts=' + JSON.stringify(seasons.map((s) => s.episodesCount || null)),
      'saisons=' + seasons.length,
      'films=' + (((a.options.FILM_OPTIONS || {}).names || []).length));
  }
})().catch((e) => { console.error(e); process.exit(1); });
