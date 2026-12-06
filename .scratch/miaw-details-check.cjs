const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const TITLES = ['Dune', 'Oppenheimer', 'Flow', 'Le Comte de Monte-Cristo', 'Anatomie d une chute', 'Interstellar',
  'Stranger Things', 'Breaking Bad', 'Lupin', 'Arcane', 'One Piece', 'The Boys'];

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  for (const t of TITLES) {
    let card;
    try { const s = await call(ctx, 'searchResults', [t], 30000); card = s[0]; } catch (e) { console.log(t, 'search ERR', e.message); continue; }
    if (!card) { console.log(t, 'no search result'); continue; }
    try {
      const d = await call(ctx, 'extractDetails', [card.id], 30000);
      const bits = [d.title, d.year || '', d.image ? 'poster' : 'NO-POSTER', d.genres && d.genres.length ? d.genres.join(',') : 'NO-GENRES', d.description ? d.description.length + 'c' : 'NO-DESC'];
      console.log(`${t} -> ${card.id} | ${bits.join(' | ')}`);
    } catch (e) {
      console.log(`${t} -> ${card.id} | details ERR ${e.message}`);
    }
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
