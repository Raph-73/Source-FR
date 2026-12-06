const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Franime', 'index.js'));
  const home = await call(ctx, 'discoveryHome', [], 30000);
  const hero = (home.sections || []).find(s => s.style === 'hero');
  const ids = (hero ? hero.items : []).slice(0, 6).map(it => it.id);
  for (const id of ids) {
    const res = await ctx.fetchv2('https://api.franime.fr/api/anime-by-id/' + id, {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      'Origin': 'https://franime.fr',
      'Referer': 'https://franime.fr/'
    }, 'GET', null, { timeoutMs: 15000 });
    let o = null;
    try { o = await res.json(); } catch (_) { o = null; }
    if (!o) { console.log(id, 'status', res.status, 'body', String(res.body).slice(0, 120)); continue; }
    console.log('\nID', id, o.title_fr || o.title || o.titre || '', '\nkeys:', Object.keys(o).join(', '));
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string' && /^(https?:|\d+$)/.test(v) && k !== 'id') console.log('  ', k, '=', v.slice(0, 110));
    }
  }
})().catch(e => { console.error('FAILED', e); process.exitCode = 1; });
