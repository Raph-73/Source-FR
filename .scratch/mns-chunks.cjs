const fs = require('fs');
const path = require('path');
const HOST = 'https://www.mugiwara-no-streaming.com';
const html = fs.readFileSync(process.argv[2], 'utf8');
const chunks = Array.from(new Set(Array.from(html.matchAll(/_next\/static\/chunks\/[^"']+?\.js/g), (m) => m[0])));
console.log('chunks', chunks.length);
const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36' };
(async () => {
  for (const p of chunks) {
    const r = await fetch(HOST + '/' + p, { headers });
    const t = await r.text();
    if (/lecture|animeServer|\/api\//i.test(t)) {
      const hits = [];
      for (const re of [/lecture/gi, /animeServer/gi, /\/api\/[A-Za-z0-9_?=&/.-]+/gi, /episodes\/saison/gi]) {
        const ms = t.match(re);
        if (ms) hits.push(ms.slice(0, 5).join(' '));
      }
      console.log('==', p, r.status, t.length, hits.join(' || '));
      const i = t.search(/lecture/i);
      if (i >= 0) console.log('   ctx', t.slice(Math.max(0, i - 300), i + 400));
    }
  }
})();
