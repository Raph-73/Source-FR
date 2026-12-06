const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const SITE = 'https://miaw.tv';

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const queries = ['bleach', 'the ark', 'one piece', 'grey', 'rick', 'avatar', 'the rookie', 'naruto', 'dragon', 'demon slayer', 'house', 'lost', 'friends', 'the office', 'dune', 'odyssee', 'the odyssey', 'fall', 'masterplan', 'outer banks'];

  for (const q of queries) {
    const r = await fetch(`${SITE}/api/search?q=` + encodeURIComponent(q), { headers: { 'User-Agent': UA, Accept: 'application/json', Referer: SITE + '/' } });
    const j = await r.json().catch(() => null);
    const titles = j && j.data && j.data.titles;
    if (!Array.isArray(titles)) { console.log(q, 'no titles', r.status); continue; }
    const missSlug = titles.filter(t => !t.slug).length;
    console.log(`${q}: ${titles.length} titles, missing slug ${missSlug}; sample:`, titles.slice(0, 3).map(t => `${t.kind}:${t.id}:${JSON.stringify(t.slug)}`).join(' '));

    // run module search + open first 3 series/movies
    let cards;
    try { cards = await call(ctx, 'searchResults', [q], 30000); } catch (e) { console.log('  searchResults ERR', e.message); continue; }
    for (const c of (cards || []).slice(0, 3)) {
      try {
        const d = await call(ctx, 'extractDetails', [c.href], 30000);
        console.log('   open', c.href, '->', d ? d.title : 'null');
        if (d && /^series-/.test(c.href)) {
          const eps = await call(ctx, 'extractEpisodes', [c.href], 60000);
          console.log('     episodes:', Array.isArray(eps) ? eps.length : 'not-array');
        }
      } catch (e) { console.log('   open', c.href, 'ERR', e.message); }
    }
  }
})().catch(e => { console.error('probe failed', e); process.exit(1); });
