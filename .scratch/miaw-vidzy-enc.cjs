const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { candidates } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  const t = candidates(res).find(c => /vidzy/.test(c.url));
  const variants = [
    { name: 'identity', h: { ...t.headers } },
    { name: 'br-zstd', h: { ...t.headers, 'Accept-Encoding': 'gzip, deflate, br, zstd' } },
    { name: 'gzip', h: { ...t.headers, 'Accept-Encoding': 'gzip, deflate' } },
    { name: 'chrome-ua', h: { ...t.headers, 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36' } }
  ];
  for (const v of variants) {
    const r = await fetch(t.url, { headers: v.h });
    const text = await r.text();
    console.log(v.name, r.status, text.length, text.slice(0, 140).replace(/\r?\n/g, ' | '));
  }
})();
