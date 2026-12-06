const https = require('node:https');
const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  Accept: 'text/html', Referer: 'https://www.mugiwara-no-streaming.com/'
};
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
https.get('https://www.mugiwara-no-streaming.com/catalogue/one-piece', { headers: H }, (r) => {
  let b = ''; r.on('data', (c) => b += c);
  r.on('end', () => {
    const a = JSON.parse(jsonAfter(flightText(b), '"anime":'));
    const f = a.options.FILM_OPTIONS;
    console.log('detail FILM keys', Object.keys(f), 'names', f.names.length, 'lang', f.lang ? Object.keys(f.lang) : 'none');
    if (f.lang) for (const k of Object.keys(f.lang)) console.log(k, 'rows', f.lang[k].length, 'lens', f.lang[k].map((x) => x.length).join(','));
  });
});
