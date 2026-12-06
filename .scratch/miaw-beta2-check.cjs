const path = require('node:path');
const https = require('node:https');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const MODULE = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js');

function get(url, headers, range) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const h = Object.assign({}, headers || {});
    if (range) h.Range = range;
    const req = https.request(u, { method: 'GET', headers: h }, (res) => {
      const chunks = [];
      let n = 0;
      res.on('data', (c) => { n += c.length; if (n < 6000) chunks.push(c); if (n > 200000) res.destroy(); });
      res.on('end', () => resolve({ status: res.statusCode, ct: res.headers['content-type'] || '', body: Buffer.concat(chunks).toString('utf8').slice(0, 400) }));
      res.on('error', () => resolve({ status: res.statusCode || 0, ct: '', body: '' }));
    });
    req.on('error', (e) => resolve({ status: 0, ct: '', body: 'ERR ' + e.message }));
    req.setTimeout(12000, () => { req.destroy(); resolve({ status: 0, ct: '', body: 'timeout' }); });
    req.end();
  });
}

async function probeStream(ctx, href, lang) {
  const t0 = Date.now();
  let out;
  try {
    out = await call(ctx, 'extractStreamUrl', [href, lang], 40000);
  } catch (e) {
    return { href, lang, ok: false, ms: Date.now() - t0, err: e.message };
  }
  const ms = Date.now() - t0;
  if (!out || !out.url) {
    return { href, lang, ok: false, ms, err: (out && out.error && out.error.message) || 'no url' };
  }
  const host = (String(out.url).match(/^https?:\/\/([^\/?#]+)/) || [])[1] || '';
  let proof = '';
  if (String(out.streamType) === 'mp4' || /\.mp4(?:$|[?#])/i.test(out.url)) {
    const r = await get(out.url, out.headers, 'bytes=0-1');
    proof = `range ${r.status} ct=${r.ct.slice(0, 30)}`;
  } else {
    const r = await get(out.url, out.headers);
    proof = `${r.status} ${/#EXTM3U/.test(r.body) ? 'EXTM3U ok' : 'NOT HLS: ' + r.body.slice(0, 60)}`;
  }
  return {
    href, lang, ok: true, ms, host,
    type: out.streamType, quality: out.quality, provider: out.provider || '',
    q: (out.qualities || []).length, servers: (out.servers || []).map((s) => s.label || s.name).join(' | '),
    proof
  };
}

(async () => {
  const ctx = loadModule(MODULE);

  const t0 = Date.now();
  const home = await call(ctx, 'discoveryHome', [], 60000);
  const sections = (home && home.sections) || [];
  console.log(`home ${Date.now() - t0}ms sections=${sections.length} items=${sections.reduce((a, s) => a + (s.items || []).length, 0)}`);
  for (const s of sections) console.log('   ', s.id, (s.items || []).length);

  const terms = ['Friends', 'Rick et Morty', 'Bleach', 'Dune'];
  const found = {};
  for (const t of terms) {
    const t1 = Date.now();
    let cards = [];
    try { cards = await call(ctx, 'searchResults', [t], 30000); } catch (e) { console.log(t, 'search ERR', e.message); continue; }
    console.log(`search ${t} ${Date.now() - t1}ms -> ${cards.length}`);
    if (cards[0]) { found[t] = cards[0]; console.log('   ', cards[0].id, '|', cards[0].title); }
  }

  for (const name of ['Friends', 'Rick et Morty', 'Bleach']) {
    const card = found[name];
    if (!card) continue;
    const t1 = Date.now();
    let list = [];
    try { list = await call(ctx, 'extractEpisodes', [card.id], 60000); } catch (e) {
      console.log(`${name} episodes ERR: ${e.message}`);
      continue;
    }
    console.log(`${name} episodes ${Date.now() - t1}ms -> ${list.length} (first s${list[0] && list[0].season}e${list[0] && list[0].number}, last s${list[list.length - 1] && list[list.length - 1].season}e${list[list.length - 1] && list[list.length - 1].number})`);
    const picks = [list[0], list[Math.floor(list.length / 2)], list[list.length - 1]].filter(Boolean);
    for (const ep of picks) {
      console.log('  ', JSON.stringify(await probeStream(ctx, ep.href, 'dub')));
    }
  }

  const movie = found['Dune'];
  if (movie) {
    const t1 = Date.now();
    try {
      const d = await call(ctx, 'extractDetails', [movie.id], 30000);
      console.log(`Dune details ${Date.now() - t1}ms -> ${d && d.title} | poster ${!!(d && d.image)} | ${d && d.year}`);
    } catch (e) { console.log('Dune details ERR', e.message); }
    const eps = await call(ctx, 'extractEpisodes', [movie.id], 20000);
    console.log('Dune episodes ->', JSON.stringify(eps));
    if (eps && eps[0]) console.log('  ', JSON.stringify(await probeStream(ctx, eps[0].href, 'dub')));
    if (eps && eps[0]) console.log('  ', JSON.stringify(await probeStream(ctx, eps[0].href, 'sub')));
  }

  if (found['Friends']) {
    const list = await call(ctx, 'extractEpisodes', [found['Friends'].id], 60000);
    if (list && list[1]) console.log('friends ep2 sub', JSON.stringify(await probeStream(ctx, list[1].href, 'sub')));
  }

  process.exit(0);
})().catch((e) => { console.error('probe failed', e); process.exit(1); });
