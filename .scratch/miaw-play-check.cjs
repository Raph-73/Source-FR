const path = require('node:path');
const https = require('node:https');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

function head(url, headers, range) {
  return new Promise((resolve) => {
    const h = Object.assign({}, headers || {});
    if (range) h.Range = range;
    const req = https.request(new URL(url), { method: 'GET', headers: h }, (res) => {
      let n = 0, s = '';
      res.on('data', (c) => { n += c.length; if (s.length < 40) s += c.toString('latin1').slice(0, 40); if (n > 4000) res.destroy(); });
      res.on('close', () => resolve({ status: res.statusCode || 0, n, s }));
    });
    req.on('error', (e) => resolve({ status: 0, n: 0, s: 'ERR ' + e.message }));
    req.setTimeout(15000, () => { req.destroy(); resolve({ status: 0, n: 0, s: 'timeout' }); });
    req.end();
  });
}

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const home = await call(ctx, 'discoveryHome', [], 60000);
  const sections = (home && home.sections) || [];
  const movies = (sections.find((s) => s.id === 'movies-rating') || {}).items || [];
  const series = (sections.find((s) => s.id === 'series-rating') || {}).items || [];
  const picks = [];
  for (let i = 0; i < 5; i++) { if (movies[i]) picks.push(movies[i]); if (series[i]) picks.push(series[i]); }

  let ok = 0;
  for (const card of picks) {
    const t0 = Date.now();
    let eps;
    try { eps = await call(ctx, 'extractEpisodes', [card.href], 90000); } catch (e) {
      console.log(`OPEN-FAIL ${card.title} | ${card.href} | ${e.message}`);
      continue;
    }
    const ep = eps[Math.min(1, eps.length - 1)];
    let out;
    try { out = await call(ctx, 'extractStreamUrl', [ep.href, 'dub'], 40000); } catch (e) {
      console.log(`STREAM-ERR ${card.title} | ${ep.href} | ${e.message}`);
      continue;
    }
    const ms = Date.now() - t0;
    if (!out || !out.url) { console.log(`STREAM-FAIL ${card.title} | ${ep.href} | ${(out && out.error && out.error.message) || 'no url'}`); continue; }
    const hls = String(out.streamType) === 'hls';
    const r = await head(out.url, out.headers, hls ? null : 'bytes=0-1');
    const good = hls ? (r.status === 200 && /^#EXTM3U/.test(r.s)) : r.status === 206;
    if (good) ok++;
    console.log(`${good ? 'OK  ' : 'BAD '} ${card.title} | ${eps.length} eps | ${ep.href} | ${ms}ms | ${out.quality} | ${r.status}`);
  }
  console.log(`default stream verified: ${ok}/${picks.length}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
