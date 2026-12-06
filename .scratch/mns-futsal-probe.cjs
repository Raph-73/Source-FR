const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

async function get(url, headers) {
  const r = await fetch(url, { headers });
  const text = await r.text();
  return { status: r.status, ct: r.headers.get('content-type'), len: text.length, head: text.slice(0, 60).replace(/\s+/g, ' ') };
}

(async () => {
  const ctx = loadModule(mod, { verbose: false });
  const cards = await call(ctx, 'searchResults', ['futsal'], 20000);
  console.log('cards', cards.length, cards[0] && cards[0].href);
  const eps = await call(ctx, 'extractEpisodes', [cards[0].href], 25000);
  console.log('eps', eps.length, eps[0]);
  const s = await call(ctx, 'extractStreamUrl', [eps[0].href, 'sub'], 30000);
  console.log('module url', s.url && s.url.slice(0, 120));
  console.log('servers', (s.servers || []).map((x) => x.name + ' ' + x.url.slice(0, 60)));

  const url = s.url;
  const sets = {
    plain: {},
    ua: { 'User-Agent': UA },
    siteRef: { 'User-Agent': UA, 'Referer': 'https://www.mugiwara-no-streaming.com/', 'Accept': '*/*' },
    embedRef: { 'User-Agent': UA, 'Referer': 'https://voembed.net/', 'Accept': '*/*' },
    range: { 'User-Agent': UA, 'Referer': 'https://www.mugiwara-no-streaming.com/', 'Accept': '*/*', 'Range': 'bytes=0-262143' },
    noRefRange: { 'User-Agent': UA, 'Range': 'bytes=0-262143' }
  };
  for (const [name, headers] of Object.entries(sets)) {
    try { console.log(name, await get(url, headers)); } catch (e) { console.log(name, 'ERR', e.message); }
  }
  console.log('repeat siteRef', await get(url, sets.siteRef));
  console.log('repeat range', await get(url, sets.range));
})().catch((e) => console.error('FAILED', e));
