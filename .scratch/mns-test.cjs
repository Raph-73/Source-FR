const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');

(async () => {
  const ctx = loadModule(mod, { verbose: false });

  const t0 = Date.now();
  const cards = await call(ctx, 'searchResults', ['frieren'], 20000);
  console.log('search', Date.now() - t0, 'ms', cards.length);
  console.log(JSON.stringify(cards.slice(0, 3), null, 1));

  if (!cards.length) return;
  const card = cards[0];

  const t1 = Date.now();
  const details = await call(ctx, 'extractDetails', [card.href], 20000);
  console.log('details', Date.now() - t1, 'ms');
  console.log(JSON.stringify(details, null, 1));

  const t2 = Date.now();
  const eps = await call(ctx, 'extractEpisodes', [card.href], 25000);
  console.log('episodes', Date.now() - t2, 'ms', eps.length);
  console.log(JSON.stringify(eps.slice(0, 3), null, 1));
  console.log(JSON.stringify(eps.slice(-2), null, 1));

  for (const [ep, lang] of [[eps[0], 'sub'], [eps[0], 'dub']]) {
    const t3 = Date.now();
    try {
      const s = await call(ctx, 'extractStreamUrl', [ep.href, lang], 30000);
      console.log('stream', lang, ep.title, Date.now() - t3, 'ms');
      console.log(JSON.stringify(s, null, 1).slice(0, 2500));
    } catch (e) {
      console.log('stream', lang, 'THREW', e.message);
    }
  }

  const t4 = Date.now();
  const home = await call(ctx, 'discoveryHome', [], 10000);
  console.log('home', Date.now() - t4, 'ms');
  console.log(JSON.stringify(home, null, 1).slice(0, 2000));

  for (const section of home.sections) {
    if (section.viewAll && section.viewAll.mode === 'feed') {
      const t5 = Date.now();
      const feed = await call(ctx, 'discoveryFeed', [section.viewAll.feedId, 2], 12000);
      console.log('feed', section.viewAll.feedId, Date.now() - t5, 'ms', feed.items.length, 'hasMore', feed.hasMore);
    }
  }
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
