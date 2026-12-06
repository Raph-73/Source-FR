const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const titles = ['Les Simpson', 'Les Griffin', 'Esprits criminels', 'Bob l eponge'];
  for (const t of titles) {
    let card;
    try { const s = await call(ctx, 'searchResults', [t], 30000); card = s[0]; } catch (e) { console.log(t, 'search ERR', e.message); continue; }
    if (!card) { console.log(t, 'no result'); continue; }
    const t0 = Date.now();
    try {
      const list = await call(ctx, 'extractEpisodes', [card.id], 120000);
      const seasons = new Set(list.map((e) => e.season));
      console.log(`${t} (${card.id}) ${Date.now() - t0}ms -> ${list.length} eps, ${seasons.size} seasons, s${list[0].season}e${list[0].number} .. s${list[list.length - 1].season}e${list[list.length - 1].number}`);
    } catch (e) {
      console.log(`${t} (${card.id}) ${Date.now() - t0}ms ERR ${e.message}`);
    }
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
