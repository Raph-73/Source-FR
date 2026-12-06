const path = require('path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
const { probe } = require('../Synthetiq-Module-Making-Kit/tools/media_probe.cjs');
(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js'), { verbose: false });
  for (const href of ['movie-603', 'tv-1399-s1e1', 'tv-1399-s2e1']) {
    const out = await call(ctx, 'extractStreamUrl', [href], 40000);
    console.log('==', href, 'default=', out && out.defaultQuality, 'provider=', out && out.provider, 'n=', out && out.qualities && out.qualities.length);
    if (!out || !out.qualities) { console.log('FAIL', out && out.error); continue; }
    for (const q of out.qualities) {
      try {
        const t = await probe(q.url, q.headers || {}, 'video');
        console.log('  PASS', q.label, '|', t);
      } catch (e) {
        console.log('  FAIL', q.label, '|', e.message);
      }
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
