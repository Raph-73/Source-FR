const path = require('node:path');
const root = path.join(__dirname, '..');
const { loadModule, call } = require(path.join(root, 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
const { probe } = require(path.join(root, 'Synthetiq-Module-Making-Kit', 'tools', 'media_probe.cjs'));

(async () => {
  const ctx = loadModule(path.join(root, 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const targets = [
    ['series-1668-friends', 1, 1],
    ['series-60625-rick-et-morty', 1, 1],
    ['series-246-avatar-le-dernier-maitre-de-lair', 1, 1],
    ['series-79744-the-rookie-le-flic-de-los-angeles', 1, 1],
    ['series-85937-demon-slayer-kimetsu-no-yaiba', 1, 1],
    ['series-30984-bleach', 1, 1],
    ['movie-438631-dune', null, null],
    ['movie-19995-avatar', null, null]
  ];
  for (const [href, s, e] of targets) {
    const arg = s ? `${href}-s${s}e${e}` : href;
    const t0 = Date.now();
    let res, err = '';
    try { res = await call(ctx, 'extractStreamUrl', [arg, 'dub'], 90000); } catch (e) { err = e.message; }
    const ms = Date.now() - t0;
    if (!res) { console.log(arg, ms + 'ms', 'ERR', err); continue; }
    const first = (res.qualities || [])[0] || {};
    let verdict = 'no-url';
    if (first.url) {
      try {
        const hdrs = Object.assign({}, res.headers || {}, first.headers || {});
        verdict = await probe(first.url, hdrs, 'video');
      } catch (e) { verdict = 'PROBE ERR ' + e.message; }
    }
    console.log(arg, ms + 'ms', '| default:', first.label || res.quality, '| q:', (res.qualities || []).map(q => q.label).join(', '), '|', verdict.slice(0, 70));
    await new Promise(r => setTimeout(r, 1200));
  }
})().catch(e => { console.error('probe failed', e); process.exit(1); });
