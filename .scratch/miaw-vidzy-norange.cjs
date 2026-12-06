const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { candidates } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  for (const q of res.qualities || []) console.log('Q', q.label, q.height || '-', q.url.slice(0, 90));
  const target = candidates(res).find(c => /vidzy/.test(c.url));
  const r = await fetch(target.url, { headers: target.headers });
  const text = await r.text();
  console.log('no-range', r.status, text.length);
  console.log(text.slice(0, 600));
})();
