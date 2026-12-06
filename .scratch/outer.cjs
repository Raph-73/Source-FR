const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mods = [
  ['CineRegal', 'Cineregal'],
  ['NOVA', 'NOVA'],
  ['Franime', 'Franime']
];

(async () => {
  for (const [name, dir] of mods) {
    const t0 = Date.now();
    try {
      const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', dir, 'index.js'));
      const res = await call(ctx, 'searchResults', ['Outer Banks'], 60000);
      const items = Array.isArray(res) ? res : (res && res.results) || [];
      console.log(`\n== ${name} (${Date.now() - t0} ms) n=${items.length}`);
      for (const it of items.slice(0, 5)) console.log('  ', JSON.stringify({ title: it.title, href: it.href, year: it.year, type: it.type }).slice(0, 220));
    } catch (e) {
      console.log(`\n== ${name} FAILED: ${e.message}`);
    }
  }
})();
