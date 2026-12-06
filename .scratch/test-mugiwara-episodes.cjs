const path = require('node:path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
(async () => {
  const modPath = process.argv[2] || '../Synthetiq-Module-Making-Kit/Mugiwara/index.js';
  const slug = process.argv[3] || 'one-piece';
  const ctx = loadModule(path.resolve(__dirname, modPath), { verbose: false });
  const t0 = Date.now();
  const eps = await call(ctx, 'extractEpisodes', [slug], 60000);
  console.log('ms', Date.now() - t0, 'count', eps.length);
  const bySeason = {};
  let missing = 0, subOnly = 0, dubOnly = 0, both = 0, none = 0;
  for (const e of eps) {
    const key = String(e.season);
    bySeason[key] = bySeason[key] || { n: 0, sub: 0, dub: 0, missing: 0 };
    bySeason[key].n++;
    if (typeof e.subAvailable !== 'boolean' || typeof e.dubAvailable !== 'boolean') { missing++; bySeason[key].missing++; continue; }
    if (e.subAvailable && e.dubAvailable) both++;
    else if (e.subAvailable) subOnly++;
    else if (e.dubAvailable) dubOnly++;
    else none++;
    if (e.subAvailable) bySeason[key].sub++;
    if (e.dubAvailable) bySeason[key].dub++;
  }
  console.log('both', both, 'subOnly', subOnly, 'dubOnly', dubOnly, 'none', none, 'missingFlags', missing);
  console.log(JSON.stringify(bySeason, null, 0));
  console.log('sample', JSON.stringify(eps.slice(0, 3)));
})();
