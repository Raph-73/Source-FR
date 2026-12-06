const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');

(async () => {
  const ctx = loadModule(mod, { verbose: false });
  const t0 = Date.now();
  const home = await call(ctx, 'discoveryHome', [], 12000);
  console.log('home', Date.now() - t0, 'ms', 'sections', home.sections.length);
  const hero = home.sections.find((s) => s.id === 'hero');
  console.log('hero items', hero ? hero.items.length : 0);
  for (const it of (hero ? hero.items : [])) {
    console.log(JSON.stringify({ title: it.title, image: it.image, backdrop: it.backdrop, poster: it.poster, genres: it.genres, seasons: it.seasons, episodes: it.episodes }));
  }
  for (const s of home.sections) console.log('section', s.id, s.style, s.items.length);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
