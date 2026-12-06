const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  for (const ep of [1, 2, 3, 4]) {
    const href = `tv-100757-s1e${ep}`;
    const t0 = Date.now();
    try {
      const s = await call(ctx, 'extractStreamUrl', [href, 'vf'], 120000);
      console.log(`\nEP${ep} ${Date.now() - t0}ms provider=${s.provider} quality=${s.quality}`);
      console.log('  url:', s.url);
      console.log('  servers:', (s.servers || []).map(x => x.name + ':' + (x.qualities || []).length).join(', '));
      console.log('  qualities:', (s.qualities || []).map(x => x.label).join(' | '));
    } catch (e) {
      console.log(`\nEP${ep} ${Date.now() - t0}ms THROW ${e.message}`);
    }
  }
})();
