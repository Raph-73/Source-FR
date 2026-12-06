const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');

(async () => {
  const ctx = loadModule(mod, { verbose: false });

  const eps = await call(ctx, 'extractEpisodes', ['https://www.mugiwara-no-streaming.com/catalogue/one-piece'], 60000);
  const films = eps.filter((e) => e.season === null);
  console.log('one-piece total', eps.length, 'films', films.length);
  console.log('film 1', JSON.stringify(films[0]));
  console.log('film 2', JSON.stringify(films[1]));

  for (const [label, href] of [['film-1', films[0] && films[0].href], ['film-2', films[1] && films[1].href]]) {
    for (const lang of ['sub', 'dub']) {
      const s = await call(ctx, 'extractStreamUrl', [href, lang], 40000);
      console.log(label, lang, JSON.stringify({ url: s.url, quality: s.quality, error: s.error }));
    }
  }

  const pasted = 'https://www.mugiwara-no-streaming.com/catalogue/detective-conan/films/la-14eme-cible';
  for (const lang of ['sub', 'dub']) {
    const s = await call(ctx, 'extractStreamUrl', [pasted, lang], 40000);
    console.log('pasted film', lang, JSON.stringify({ url: s.url, quality: s.quality, error: s.error }));
  }
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
