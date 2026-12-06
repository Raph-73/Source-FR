const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js'));
  const queries = ['5 centimeters per second', 'apothicaire', 'blue box', 'detective is already dead'];
  for (const q of queries) {
    try {
      const hits = await call(ctx, 'searchResults', [q], 30000);
      console.log('\nQ', q);
      for (const h of hits.slice(0, 5)) console.log(' ', h.title, '|', h.href);
    } catch (e) {
      console.log('\nQ', q, 'ERR', e.message);
    }
  }
})();
