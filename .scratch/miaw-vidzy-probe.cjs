const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { probe } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  for (const q of res.qualities || []) {
    const headers = { ...(res.headers || {}), ...(q.headers || {}) };
    try { console.log('PASS', q.label, await probe(q.url, headers)); }
    catch (e) {
      console.log('FAIL', q.label, e.message);
      const r = await fetch(q.url, { headers: { ...headers, Range: 'bytes=0-262143' } });
      const t = await r.text();
      console.log('   direct', r.status, t.length, t.slice(0, 200).replace(/\r?\n/g, ' | '));
    }
  }
})();
