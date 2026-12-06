const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const MOD = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js');
const SITE = 'https://www.mugiwara-no-streaming.com';

function t0() { return Date.now(); }

(async () => {
  const ctx = loadModule(MOD);
  for (const slug of ['les-carnets-de-lapothicaire', 'blue-box', 'one-piece', '5-centimeters-per-second', 'frieren']) {
    const start = t0();
    const d = await call(ctx, 'extractDetails', [SITE + '/catalogue/' + slug]);
    console.log(slug, 'details', (t0() - start) + 'ms', 'seasons=' + d.seasons, 'episodes=' + d.episodes,
      'films=' + d.films, 'image=' + String(d.image || '').slice(0, 80));
  }
  const film = await call(ctx, 'extractStreamUrl', [SITE + '/catalogue/5-centimeters-per-second/films/5-centimeters-per-second#film-0', 'sub']);
  console.log('5cm film sub', film.error ? JSON.stringify(film.error) : film.streamType + ' ' + film.quality + ' ' + film.streams.length + ' streams');
  const s3e6 = await call(ctx, 'extractStreamUrl', [SITE + '/catalogue/les-carnets-de-lapothicaire/episodes/saison3#ep-6', 'dub']);
  console.log('Apothecary S3E6 dub', s3e6.error ? JSON.stringify(s3e6.error) : s3e6.streamType + ' ' + s3e6.quality + ' ' + s3e6.streams.length + ' streams');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
