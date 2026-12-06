const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');
const SITE = 'https://www.mugiwara-no-streaming.com/catalogue/';

async function one(ctx, slug, streamPick) {
  console.log('\n===== ' + slug);
  const details = await call(ctx, 'extractDetails', [SITE + slug], 25000);
  console.log('details:', JSON.stringify({
    title: details.title, seasons: details.seasons, films: details.films,
    episodes: details.episodes, image: details.image, backdrop: details.backdrop
  }));

  const t = Date.now();
  const eps = await call(ctx, 'extractEpisodes', [SITE + slug], 40000);
  console.log('episodes:', eps.length, 'in', Date.now() - t, 'ms');
  const seasons = {};
  for (const e of eps) seasons[String(e.season)] = (seasons[String(e.season)] || 0) + 1;
  console.log('by season:', JSON.stringify(seasons));
  console.log('first:', JSON.stringify(eps[0]));
  console.log('last:', JSON.stringify(eps[eps.length - 1]));

  for (const pick of streamPick) {
    const ep = pick(eps);
    if (!ep) { console.log('stream: pick not found'); continue; }
    for (const lang of ['sub', 'dub']) {
      const t2 = Date.now();
      const s = await call(ctx, 'extractStreamUrl', [ep.href, lang], 40000);
      console.log('stream', lang, ep.title, '->', Date.now() - t2, 'ms',
        JSON.stringify({ url: s.url, quality: s.quality, error: s.error, lang: s.lang }));
    }
  }
}

(async () => {
  const ctx = loadModule(mod, { verbose: false });
  await one(ctx, '5-centimeters-per-second', [
    (eps) => eps.find((e) => e.season === null)
  ]);
  await one(ctx, 'les-carnets-de-lapothicaire', [
    (eps) => eps.find((e) => e.season === 3 && e.number === 1)
  ]);
  await one(ctx, 'blue-box', [
    (eps) => eps.find((e) => e.season === 2 && e.number === 1)
  ]);
  await one(ctx, 'the-detective-is-already-dead', [
    (eps) => eps.find((e) => e.season === 2 && e.number === 1)
  ]);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
