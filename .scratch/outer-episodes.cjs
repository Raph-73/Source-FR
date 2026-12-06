const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

async function probe(url, headers) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 8000);
    const r = await fetch(url, { headers, signal: c.signal });
    clearTimeout(t);
    const b = Buffer.from(await r.arrayBuffer());
    return `${r.status} ${b.length}B ${String(r.headers.get('content-type') || '')} :: ${b.toString('utf8').slice(0, 90).replace(/\n/g, ' | ')}`;
  } catch (e) { return 'ERR ' + String(e.message || e).slice(0, 80); }
}

(async () => {
  for (const [name, dir] of [['CineRegal', 'Cineregal'], ['NOVA', 'NOVA']]) {
    console.log(`\n######## ${name}`);
    const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', dir, 'index.js'));
    for (let ep = 1; ep <= 6; ep++) {
      const href = 'tv-100757-s1e' + ep;
      const t0 = Date.now();
      try {
        const s = await call(ctx, 'extractStreamUrl', [href], 90000);
        const names = (s.servers || []).map(x => x.name + '(' + (x.qualities || []).length + ')').join(',');
        const hosts = [...new Set([s.url].concat((s.qualities || []).map(q => q.url)).map(u => { try { return new URL(u).host; } catch (_) { return '?'; } }))].join(',');
        console.log(`EP${ep} ${Date.now() - t0}ms provider=${s.provider} q=${s.quality} servers=[${names}] hosts=${hosts}`);
        console.log('    ', await probe(s.url, s.headers));
      } catch (e) { console.log(`EP${ep} FAILED ${Date.now() - t0}ms ${e.message}`); }
    }
  }
})();
