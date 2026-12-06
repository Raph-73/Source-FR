const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');

(async () => {
  const ctx = loadModule(mod, { verbose: false });
  const cards = await call(ctx, 'searchResults', ['one piece'], 20000);
  console.log('search', cards.map((c) => c.title + ' <' + c.href.split('/').pop() + '>').join(' | '));
  const card = cards.find((c) => c.href.endsWith('/one-piece'));
  if (!card) return console.log('no one-piece');

  const t0 = Date.now();
  const d = await call(ctx, 'extractDetails', [card.href], 20000);
  console.log('details', Date.now() - t0, 'ms', JSON.stringify({ title: d.title, seasons: d.seasons, episodes: d.episodes, genres: d.genres, status: d.status, demographic: d.demographic }));

  const t1 = Date.now();
  const eps = await call(ctx, 'extractEpisodes', [card.href], 30000);
  console.log('episodes', Date.now() - t1, 'ms', eps.length);
  const first = eps[0], last = eps[eps.length - 1];
  console.log('first', JSON.stringify(first));
  console.log('last', JSON.stringify(last));

  for (const ep of [first, eps[500], eps[1000], last].filter(Boolean)) {
    for (const lang of ['sub', 'dub']) {
      const t2 = Date.now();
      try {
        const s = await call(ctx, 'extractStreamUrl', [ep.href, lang], 30000);
        console.log('stream', ep.season + 'x' + ep.number, lang, Date.now() - t2, 'ms', s.error ? 'ERR ' + s.error.message : s.quality + ' | ' + (s.streams.length / 2) + ' variants');
      } catch (e) {
        console.log('stream', ep.season + 'x' + ep.number, lang, 'THREW', e.message);
      }
    }
  }
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
