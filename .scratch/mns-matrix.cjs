const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');

async function head(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.mugiwara-no-streaming.com/' }, method: 'GET' });
    const buf = Buffer.from(await res.arrayBuffer()).subarray(0, 16);
    return res.status + ' ' + buf.toString('hex').slice(0, 12);
  } catch (e) { return 'ERR ' + e.message; }
}

(async () => {
  const ctx = loadModule(mod, { verbose: false });

  for (const q of process.argv.slice(2)) {
    const t0 = Date.now();
    try {
      const cards = await call(ctx, 'searchResults', [q], 20000);
      console.log('== search', JSON.stringify(q), Date.now() - t0, 'ms', cards.length);
      console.log('   first:', cards.slice(0, 3).map((c) => c.title + ' <' + c.href.split('/').pop() + '>').join(' | '));
      if (!cards.length) continue;
      const card = cards[0];

      const t1 = Date.now();
      const d = await call(ctx, 'extractDetails', [card.href], 20000);
      console.log('   details', Date.now() - t1, 'ms', JSON.stringify({ title: d.title, seasons: d.seasons, episodes: d.episodes, poster: d.poster, banner: d.banner }));
      console.log('   img poster', await head(d.poster), '| banner', await head(d.banner));

      const t2 = Date.now();
      const eps = await call(ctx, 'extractEpisodes', [card.href], 25000);
      console.log('   episodes', Date.now() - t2, 'ms', eps.length, '| first', eps[0] && eps[0].title, '| last', eps[eps.length - 1] && eps[eps.length - 1].title);

      for (const lang of ['sub', 'dub']) {
        const t3 = Date.now();
        try {
          const s = await call(ctx, 'extractStreamUrl', [eps[0].href, lang], 30000);
          console.log('   stream', lang, Date.now() - t3, 'ms', s.error ? 'ERR ' + s.error.message : s.quality + ' | streams ' + (s.streams.length / 2) + ' | servers ' + s.servers.length);
        } catch (e) {
          console.log('   stream', lang, 'THREW', e.message);
        }
      }
    } catch (e) {
      console.log('== search', JSON.stringify(q), 'FAILED', e.message);
    }
  }
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
