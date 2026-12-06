const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const MOD = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');
const SITE = 'https://www.mugiwara-no-streaming.com';

function ep(slug, season, episode) { return SITE + '/catalogue/' + slug + '/episodes/saison' + season + '#ep-' + episode; }

const cases = [
  { slug: '5-centimeters-per-second', label: '5cm' },
  { slug: 'les-carnets-de-lapothicaire', label: 'Apothecary' },
  { slug: 'blue-box', label: 'Blue Box' },
  { slug: 'the-detective-is-already-dead', label: 'Detective' }
];

(async () => {
  const ctx = loadModule(MOD);
  for (const c of cases) {
    const details = await call(ctx, 'extractDetails', [SITE + '/catalogue/' + c.slug]);
    const eps = await call(ctx, 'extractEpisodes', [SITE + '/catalogue/' + c.slug]);
    const list = Array.isArray(eps) ? eps : (eps && eps.episodes) || [];
    const bySeason = {};
    for (const e of list) {
      const k = e.season === null ? 'film' : String(e.season);
      bySeason[k] = (bySeason[k] || 0) + 1;
    }
    console.log(c.label, 'details.seasons=' + details.seasons, 'details.episodes=' + details.episodes,
      'listed=' + list.length, JSON.stringify(bySeason));
    const last = list[list.length - 1];
    if (last) console.log('  last:', last.number, last.season, last.title || '', last.href);
  }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
