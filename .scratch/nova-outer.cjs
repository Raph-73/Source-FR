const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'NOVA', 'index.js'), { verbose: false });
  const eps = await call(ctx, 'extractEpisodes', ['tv-100757'], 90000);
  const list = Array.isArray(eps) ? eps : (eps && eps.episodes) || [];
  console.log('episodes', list.length, JSON.stringify(list.slice(0, 3)).slice(0, 500));
  for (const e of list.slice(0, 4)) {
    const t0 = Date.now();
    try {
      const s = await call(ctx, 'extractStreamUrl', [e.href || e.id], 120000);
      console.log(`\nEP${e.number} ${Date.now() - t0}ms err=${s.error ? s.error.message : '-'} quality=${s.quality}`);
      console.log(' url:', s.url);
      console.log(' headers:', JSON.stringify(s.headers));
      console.log(' servers:', (s.servers || []).map(x => x.name + ':' + x.url).join(' | '));
    } catch (err) { console.log(`EP${e.number} THROW ${err.message}`); }
  }
})();
