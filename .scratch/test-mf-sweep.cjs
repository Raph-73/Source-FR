const path = require('path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
const { probe } = require('../Synthetiq-Module-Making-Kit/tools/media_probe.cjs');
(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js'), { verbose: false });
  for (const href of ['movie-550', 'movie-872585', 'tv-1396-s1e1', 'tv-94997-s1e1', 'tv-30984-s1e1', 'tv-239334-s1e1']) {
    const t0 = Date.now();
    const out = await call(ctx, 'extractStreamUrl', [href], 40000);
    const ms = Date.now() - t0;
    if (!out || !out.url) { console.log('FAIL', href, ms + 'ms', out && out.error && out.error.message); continue; }
    try {
      const sig = await probe(out.url, out.headers || {}, 'video');
      console.log('PASS', href, ms + 'ms', out.defaultQuality, out.provider, '|', sig);
    } catch (e) {
      console.log('FAIL', href, ms + 'ms', out.defaultQuality, out.provider, '|', e.message);
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
