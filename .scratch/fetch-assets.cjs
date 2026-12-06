const fs = require('node:fs');
const path = require('node:path');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

(async () => {
  const idx = fs.readFileSync('index-C2G3k23f.js', 'utf8');
  const names = [...new Set([...idx.matchAll(/assets\/([A-Za-z0-9_.-]+\.js)/g)].map((m) => m[1]))];
  fs.mkdirSync('assets', { recursive: true });
  console.log('assets found', names.length);
  let ok = 0;
  for (const n of names) {
    const out = path.join('assets', n);
    if (fs.existsSync(out)) { ok++; continue; }
    try {
      const r = await fetch('https://stream-flix.lol/assets/' + n, { headers: { 'User-Agent': UA, Referer: 'https://stream-flix.lol/' } });
      if (r.ok) { fs.writeFileSync(out, Buffer.from(await r.arrayBuffer())); ok++; }
    } catch (_) {}
  }
  console.log('downloaded', ok);
})();
