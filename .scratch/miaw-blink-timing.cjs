const https = require('node:https');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const SITE = 'https://miaw.tv';
const JSONH = { 'User-Agent': UA, 'Accept': 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', 'Referer': SITE + '/' };

function req(url, headers, method) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const u = new URL(url);
    const r = https.request(u, { method: method || 'GET', headers: Object.assign({}, headers) }, (res) => {
      const chunks = []; let n = 0;
      res.on('data', (c) => { n += c.length; chunks.push(c); if (n > 600000) res.destroy(); });
      res.on('close', () => resolve({ status: res.statusCode || 0, loc: res.headers.location || '', ct: res.headers['content-type'] || '', cl: res.headers['content-length'] || '', ms: Date.now() - t0, s: Buffer.concat(chunks).toString('latin1') }));
    });
    r.on('error', (e) => resolve({ status: 0, loc: '', ms: Date.now() - t0, s: 'ERR ' + e.message }));
    r.setTimeout(20000, () => { r.destroy(); resolve({ status: 0, ms: Date.now() - t0, s: 'timeout' }); });
    r.end();
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { 'User-Agent': UA, 'Referer': SITE + '/', 'Range': 'bytes=0-1' };

const SAMPLES = [
  ['tv', '60059', 1, 1, 'Better Call Saul s1e1'],
  ['tv', '60059', 1, 2, 'Better Call Saul s1e2'],
  ['tv', '60059', 5, 1, 'Better Call Saul s5e1'],
  ['tv', '1396', 1, 1, 'Breaking Bad s1e1'],
  ['tv', '1399', 1, 1, 'Game of Thrones s1e1'],
  ['tv', '1668', 1, 1, 'Friends s1e1'],
  ['movie', '27205', 0, 0, 'Inception'],
  ['movie', '155', 0, 0, 'The Dark Knight']
];

(async () => {
  for (const [type, id, season, episode, label] of SAMPLES) {
    const watch = type === 'movie'
      ? `${SITE}/api/watch/movie/${id}`
      : `${SITE}/api/watch/series/${id}?season=${season}&episode=${episode}`;
    const wr = await req(watch, JSONH);
    let players = [];
    try { players = JSON.parse(wr.s).data.players || []; } catch (_) {}
    const blink = players.find((p) => /\/api\/blink\/v\//i.test(String(p.src)));
    console.log(`\n${label} | watch ${wr.status} ${wr.ms}ms | players ${players.length} | blink ${blink ? blink.src : 'NONE'}`);
    if (!blink) { await sleep(600); continue; }
    let cur = /^https?:/i.test(blink.src) ? blink.src : SITE + blink.src;
    const t0 = Date.now();
    for (let hop = 0; hop < 8; hop++) {
      const r = await req(cur, H);
      console.log(`  hop${hop} ${r.status} ${r.ms}ms ${r.ct} ${r.cl ? 'cl=' + r.cl : ''} ${r.loc ? '-> ' + r.loc.slice(0, 90) : ''} ${r.status === 206 ? JSON.stringify(r.s.slice(4, 24)) : ''}`);
      if (r.status >= 300 && r.status < 400 && r.loc) { cur = new URL(r.loc, cur).toString(); continue; }
      break;
    }
    console.log('  total', Date.now() - t0, 'ms ->', cur.slice(0, 110));
    await sleep(600);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
