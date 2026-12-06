const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { candidates, probe } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  const list = candidates(res);
  for (let i = 0; i < list.length; i++) {
    console.log('route', i + 1, JSON.stringify(list[i].headers), '\n ', list[i].url);
    try { console.log('  PASS', await probe(list[i].url, list[i].headers)); }
    catch (e) { console.log('  FAIL', e.message); }
  }
})();
