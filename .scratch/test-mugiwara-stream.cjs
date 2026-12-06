const path = require('node:path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
(async () => {
  const modPath = process.argv[2];
  const href = process.argv[3];
  const lang = process.argv[4] || 'sub';
  const ctx = loadModule(path.resolve(modPath), { verbose: false });
  const t0 = Date.now();
  try {
    const out = await call(ctx, 'extractStreamUrl', [href, lang], 70000);
    const shown = JSON.parse(JSON.stringify(out));
    function trim(x) {
      if (!x || typeof x !== 'object') return x;
      if (Array.isArray(x)) return x.map(trim);
      const o = {};
      for (const k of Object.keys(x)) {
        if (/url$|^url/i.test(k) && typeof x[k] === 'string') o[k] = x[k].split('?')[0].slice(0, 140);
        else o[k] = trim(x[k]);
      }
      return o;
    }
    console.log('ms', Date.now() - t0);
    console.log(JSON.stringify(trim(shown), null, 1).slice(0, 6000));
  } catch (e) { console.error('ERR', e.message); }
})();
