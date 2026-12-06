const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  for (const q of (res && res.qualities) || []) console.log(q.label, '\n  ', q.url);
  const vid = ((res && res.servers) || []).find(s => s.name === 'Vidzy');
  if (vid) {
    const r = await fetch(vid.url, { headers: vid.headers });
    const text = await r.text();
    console.log('--- vidzy master', r.status, text.length);
    console.log(text.slice(0, 800));
  }
})();
