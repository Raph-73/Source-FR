const path = require('path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
(async () => {
  for (const [name, file] of [['Franime', 'Franime/index.js'], ['CineRegal', 'Cineregal/index.js'], ['NOVA', 'NOVA/index.js']]) {
    try {
      const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/' + file), { verbose: false });
      const home = await call(ctx, 'discoveryHome', []);
      const first = home && home.sections && home.sections[0] && home.sections[0].items;
      const item = first && (first[0] || {});
      if (!item) { console.log(name, 'no item'); continue; }
      const d = await call(ctx, 'extractDetails', [item.href || item.url || item.id]);
      console.log(name, 'image =', String(d.image || '').slice(0, 120));
      console.log(name, 'poster =', String(d.poster || '').slice(0, 120));
    } catch (e) { console.log(name, 'ERR', e.message); }
  }
})();
