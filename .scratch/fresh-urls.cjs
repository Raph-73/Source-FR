const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  const out = {};
  for (const ep of [1, 2, 3]) {
    const s = await call(ctx, 'extractStreamUrl', [`tv-100757-s1e${ep}`, 'vf'], 120000);
    out['EP' + ep] = s.url;
  }
  console.log(JSON.stringify(out, null, 2));
  require('fs').writeFileSync('.scratch/fresh-urls.json', JSON.stringify(out, null, 2));
})();
