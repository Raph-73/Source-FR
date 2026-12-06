const path = require('path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js'), { verbose: false });
  for (const href of ['movie-603', 'tv-1399-s1e1']) {
    try {
      const out = await call(ctx, 'extractStreamUrl', [href], 40000);
      console.log('==', href, 'OK');
      console.log(JSON.stringify(out, null, 1).slice(0, 1200));
    } catch (e) {
      console.log('==', href, 'FAIL', e.message);
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
