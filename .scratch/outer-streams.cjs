const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mods = [
  ['CineRegal', 'Cineregal'],
  ['NOVA', 'NOVA']
];

(async () => {
  for (const [name, dir] of mods) {
    console.log(`\n######## ${name}`);
    const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', dir, 'index.js'));
    let eps;
    try {
      eps = await call(ctx, 'extractEpisodes', ['tv-100757'], 60000);
    } catch (e) { console.log('episodes FAILED', e.message); continue; }
    const list = Array.isArray(eps) ? eps : (eps && eps.episodes) || [];
    console.log('episodes:', list.length);
    for (const e of list.slice(0, 4)) console.log('  ', JSON.stringify(e).slice(0, 240));
    for (const e of list.slice(0, 2)) {
      const t0 = Date.now();
      try {
        const s = await call(ctx, 'extractStreamUrl', [e.href || e.id], 90000);
        console.log(`\n  EP ${e.number} (${Date.now() - t0} ms)`);
        console.log('   keys:', Object.keys(s).join(','));
        console.log('   provider:', s.provider, '| quality:', s.quality, '| default:', s.defaultQuality, '| lang:', s.lang, '| streamType:', s.streamType);
        console.log('   url:', String(s.url || '').slice(0, 140));
        console.log('   streams:', JSON.stringify(s.streams || []).slice(0, 600));
        console.log('   qualities:', JSON.stringify(s.qualities || []).slice(0, 600));
        console.log('   servers:', JSON.stringify((s.servers || []).map(x => ({ name: x.name, label: x.label, url: String(x.url || '').slice(0, 90), qualities: (x.qualities || []).length }))).slice(0, 600));
      } catch (err) {
        console.log(`\n  EP ${e.number} FAILED after ${Date.now() - t0} ms: ${err.message}`);
      }
    }
  }
})();
