const path = require('node:path');
const https = require('node:https');
const root = path.join(__dirname, '..');
const { loadModule, call } = require(path.join(root, 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

function get(url, headers, range) {
  return new Promise((resolve) => {
    const h = Object.assign({}, headers || {});
    if (range) h.Range = range;
    const req = https.request(new URL(url), { method: 'GET', headers: h }, (res) => {
      let n = 0, s = '';
      res.on('data', (c) => { n += c.length; if (s.length < 120) s += c.toString('latin1'); if (n > 200000) res.destroy(); });
      res.on('close', () => resolve({ status: res.statusCode || 0, n, s, ct: res.headers['content-type'], cl: res.headers['content-length'] }));
    });
    req.on('error', (e) => resolve({ status: 0, n: 0, s: 'ERR ' + e.message }));
    req.setTimeout(20000, () => { req.destroy(); resolve({ status: 0, n: 0, s: 'timeout' }); });
    req.end();
  });
}

(async () => {
  const ctx = loadModule(path.join(root, 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const search = await call(ctx, 'searchResults', ['better call saul'], 30000);
  console.log('search:', Array.isArray(search) && search.length, search && search[0] && search[0].href);
  const card = (search || []).find((c) => /better-call-saul/i.test(c.href)) || (search || [])[0];
  if (!card) { console.log('no card'); process.exit(1); }
  const t0 = Date.now();
  const eps = await call(ctx, 'extractEpisodes', [card.href], 120000);
  console.log('episodes:', eps.length, 'in', Date.now() - t0, 'ms; first', JSON.stringify(eps.slice(0, 3)));

  for (const lang of ['dub', 'sub']) {
    for (const ep of eps.slice(0, 2)) {
      const t = Date.now();
      const out = await call(ctx, 'extractStreamUrl', [ep.href, lang], 40000);
      const ms = Date.now() - t;
      if (!out || !out.url) { console.log(lang, ep.href, 'FAIL', out && out.error && out.error.message, ms + 'ms'); continue; }
      console.log(`\n== ${lang} ${ep.href} ${ms}ms streamType=${out.streamType} quality=${out.quality} defaultQuality=${out.defaultQuality} provider=${out.provider}`);
      console.log('url:', out.url);
      console.log('headers:', JSON.stringify(out.headers));
      console.log('streams:', JSON.stringify(out.streams));
      console.log('qualities:', JSON.stringify((out.qualities || []).map((q) => ({ label: q.label, h: q.height, type: q.streamType, url: String(q.url).slice(0, 90) }))));
      console.log('servers:', JSON.stringify((out.servers || []).map((s) => ({ name: s.name, label: s.label, type: s.streamType, lang: s.lang, url: String(s.url).slice(0, 90), q: (s.qualities || []).length }))));

      const main = await get(out.url, out.headers, out.streamType === 'hls' ? null : 'bytes=0-1');
      console.log('default fetch:', main.status, main.n, main.ct, main.cl, JSON.stringify(String(main.s).slice(0, 40)));
      const bare = await get(out.url, { 'User-Agent': 'ExoPlayerLib/2.19.1 (Linux; Android 14) ExoPlayerLib/2.19.1' }, out.streamType === 'hls' ? null : 'bytes=0-1');
      console.log('exo fetch  :', bare.status, bare.n, bare.ct, bare.cl, JSON.stringify(String(bare.s).slice(0, 40)));
    }
  }
  process.exit(0);
})().catch((e) => { console.error('probe failed', e); process.exit(1); });
