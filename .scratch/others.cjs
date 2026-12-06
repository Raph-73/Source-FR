const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  for (const href of ['movie-1368337', 'movie-1400940', 'movie-1101412', 'movie-1561726', 'tv-94605-s1e1', 'tv-1396-s1e1', 'tv-100757-s1e1']) {
    try {
      const s = await call(ctx, 'extractStreamUrl', [href, 'vf'], 120000);
      console.log(`${href.padEnd(18)} provider=${s.provider || '-'} q=${s.quality} servers=${(s.servers || []).map(x => x.name + '(' + (x.qualities || []).length + ')').join('+') || '-'} err=${s.error ? s.error.message.slice(0, 60) : '-'}`);
    } catch (e) { console.log(href, 'THROW', e.message); }
  }
})();
