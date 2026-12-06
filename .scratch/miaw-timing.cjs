const path = require('node:path');
const root = path.join(__dirname, '..');
const { makeFetchv2, makeCookieJar } = require(path.join(root, 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const f = makeFetchv2(makeCookieJar());
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const SITE = 'https://miaw.tv';

(async () => {
  const r = await f('https://miaw.tv/api/watch/series/1668?season=1&episode=1', { 'User-Agent': UA, Accept: 'application/json', Referer: SITE + '/' }, 'GET', null, { timeoutMs: 8000 });
  const j = await r.json();
  const players = j.data.players;
  console.log('players:', players.map(p => `${p.entryId || p.type}:${String(p.src).slice(0, 70)}`).join('\n         '));

  const blink = players.find(p => /\/api\/blink\/v\//.test(p.src || ''));
  if (blink) {
    console.log('\n-- blink hops --');
    let cur = new URL(blink.src, SITE).href;
    for (let i = 0; i < 6; i++) {
      const t = Date.now();
      const res = await f(cur, { 'User-Agent': UA, Referer: SITE + '/', Range: 'bytes=0-1' }, 'GET', null, { timeoutMs: 6000, followRedirects: false });
      const h = res.headers || {};
      const ms = Date.now() - t;
      console.log(i, ms + 'ms', res.status, (h['content-type'] || '').slice(0, 30), cur.slice(0, 60), '->', String(h.location || '').slice(0, 80));
      if (!(res.status >= 300 && res.status < 400)) break;
      cur = new URL(h.location, cur).href;
    }
  }

  const moviez = players.find(p => p.type === 'moviez' || /api\.moviez\.ac/.test(p.src || ''));
  if (moviez) {
    console.log('\n-- moviez --');
    let t = Date.now();
    const page = await f(moviez.src, { 'User-Agent': UA, Accept: 'text/html', Referer: SITE + '/' }, 'GET', null, { timeoutMs: 6000 });
    const html = await page.text();
    console.log('page', Date.now() - t + 'ms', page.status, html.length);
    const m = html.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
    const cfg = m ? JSON.parse(m[1]) : null;
    t = Date.now();
    const sr = await f('https://api.moviez.ac/api/v2/stream', { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/json', Referer: moviez.src, Origin: 'https://api.moviez.ac' }, 'POST', JSON.stringify({ t: cfg.t }), { timeoutMs: 6000 });
    const sj = await sr.json();
    console.log('stream api', Date.now() - t + 'ms', sr.status, String(sj.hls || '').slice(0, 80));
    t = Date.now();
    const master = await f(sj.hls, { 'User-Agent': UA, Accept: '*/*', Referer: 'https://api.moviez.ac/' }, 'GET', null, { timeoutMs: 6000 });
    const mt = await master.text();
    console.log('master', Date.now() - t + 'ms', master.status, mt.length + 'b');
  }

  const vidzy = players.find(p => /vidzy\./.test(p.src || ''));
  if (vidzy) {
    console.log('\n-- vidzy --');
    const VUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
    let t = Date.now();
    const page = await f(vidzy.src, { 'User-Agent': VUA, Accept: 'text/html', Referer: SITE + '/', 'Accept-Encoding': 'identity' }, 'GET', null, { timeoutMs: 6000 });
    const html = await page.text();
    console.log('page', Date.now() - t + 'ms', page.status, html.length);
    const embed = (html.match(/(?:src|data-src)="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html)"/i) || [])[1];
    console.log('embed', embed && embed.slice(0, 80));
    if (embed) {
      t = Date.now();
      const emb = await f(embed, { 'User-Agent': VUA, Accept: '*/*', 'Accept-Encoding': 'identity', Referer: 'https://vidzy.org/' }, 'GET', null, { timeoutMs: 6000 });
      const et = await emb.text();
      console.log('emb page', Date.now() - t + 'ms', emb.status, et.length);
      const src = (et.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
      console.log('src', src && src.slice(0, 100));
      if (src) {
        t = Date.now();
        const master = await f(src, { 'User-Agent': VUA, Accept: 'application/vnd.apple.mpegurl,*/*', 'Accept-Encoding': 'identity' }, 'GET', null, { timeoutMs: 6000 });
        const mt = await master.text();
        console.log('master', Date.now() - t + 'ms', master.status, mt.length + 'b');
      }
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
