const https = require('https');
const fs = require('fs');

const slug = process.argv[2];
const url = 'https://www.mugiwara-no-streaming.com/catalogue/' + slug;

https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36' } }, (r) => {
  let html = '';
  r.on('data', (d) => { html += d; });
  r.on('end', () => {
    fs.writeFileSync('.scratch/' + slug + '-live.html', html);
    const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
    let m, out = '';
    while ((m = re.exec(html)) !== null) {
      try { out += JSON.parse(m[1]); } catch (_) {}
    }
    const mm = out.match(/myanimelist\.net\/anime\/(\d+)/);
    console.log('status', r.statusCode, 'bytes', html.length, 'mal', mm && mm[1]);
    const i = out.indexOf('"saisons"');
    if (i < 0) { console.log('no saisons'); return; }
    const s = out.indexOf('[', i);
    let depth = 0, str = false, esc = false, end = -1;
    for (let k = s; k < out.length; k++) {
      const c = out[k];
      if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
      if (c === '"') str = true;
      else if (c === '[' || c === '{') depth++;
      else if (c === ']' || c === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
    }
    try {
      const list = JSON.parse(out.slice(s, end));
      for (const x of list) console.log(x.id, '|', x.name, '| count', x.episodesCount, '|', JSON.stringify(x.langKeys));
    } catch (e) { console.log('parse fail'); }
  });
});
