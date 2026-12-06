const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  const q = (res.qualities || []).find(x => /vidzy/i.test(x.label));
  if (!q) return console.log('no vidzy quality');
  console.log('URL:', q.url);
  const r = await fetch(q.url, { headers: q.headers });
  const t = await r.text();
  console.log('immediate', r.status, t.length, t.slice(0, 120).replace(/\r?\n/g, ' | '));
})();
