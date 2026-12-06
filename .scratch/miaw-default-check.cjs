const path = require('node:path');
const https = require('node:https');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

function get(url, headers, range) {
  return new Promise((resolve) => {
    const h = Object.assign({}, headers || {});
    if (range) h.Range = range;
    const req = https.request(new URL(url), { method: 'GET', headers: h }, (res) => {
      let n = 0, head = '';
      res.on('data', (c) => {
        n += c.length;
        if (head.length < 120) head += c.toString('latin1').slice(0, 120 - head.length);
        if (n > 300000) res.destroy();
      });
      res.on('end', () => resolve({ status: res.statusCode, len: n, head }));
      res.on('close', () => resolve({ status: res.statusCode || 0, len: n, head }));
    });
    req.on('error', (e) => resolve({ status: 0, len: 0, head: 'ERR ' + e.message }));
    req.setTimeout(15000, () => { req.destroy(); resolve({ status: 0, len: 0, head: 'timeout' }); });
    req.end();
  });
}

const CASES = [
  ['tv-1668-s1e1', 'dub'],
  ['tv-60625-s5e5', 'dub'],
  ['tv-30984-s2e26', 'dub'],
  ['tv-1668-s1e2', 'sub'],
  ['movie-438631', 'sub'],
  ['movie-438631', 'dub']
];

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  for (const [href, lang] of CASES) {
    const t0 = Date.now();
    const out = await call(ctx, 'extractStreamUrl', [href, lang], 40000);
    const ms = Date.now() - t0;
    if (!out || !out.url) { console.log(href, lang, 'FAIL', out && out.error && out.error.message); continue; }
    const isHls = String(out.streamType) === 'hls';
    const range = isHls ? null : 'bytes=0-1';
    const plain = await get(out.url, out.headers, range);
    const withRef = await get(out.url, Object.assign({}, out.headers, { Referer: 'https://miaw.tv/' }), range);
    const ok = (r) => isHls ? (r.status === 200 && /^#EXTM3U/.test(r.head)) : r.status === 206;
    console.log(`${href} ${lang} ${ms}ms | ${out.quality} | ${out.streamType} | plain ${plain.status} ${ok(plain) ? 'ok' : 'BAD'} | siteRef ${withRef.status} ${ok(withRef) ? 'ok' : 'BAD'}`);
    console.log('   qualities:', (out.qualities || []).map((q) => q.label).join(' / '));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
