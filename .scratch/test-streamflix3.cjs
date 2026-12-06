const path = require('path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
const mod = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/StreamFlix/index.js');

(async () => {
  const ctx = loadModule(mod, { verbose: false });
  const t0 = Date.now();
  try {
    const eps = await call(ctx, 'extractEpisodes', ['tv-79744']);
    console.log('rookie eps', eps.length, 'in', Date.now() - t0, 'ms; seasons',
      [...new Set(eps.map((x) => x.season))].join(','),
      '| first', JSON.stringify(eps[0]), '| s8', eps.filter((x) => x.season === 8).length);
  } catch (e) { console.log('eps ERR', e.message); }

  for (const href of ['tv-79744-s1e1', 'tv-79744-s8e18']) {
    const t = Date.now();
    try {
      const s = await call(ctx, 'extractStreamUrl', [href]);
      console.log('stream', href, Date.now() - t + 'ms', s.error || s.quality, s.url || '');
      if (s.url) {
        const r = await fetch(s.url, { headers: { Range: 'bytes=0-2047' }, signal: AbortSignal.timeout(40000) });
        const b = Buffer.from(await r.arrayBuffer());
        console.log(' probe', r.status, b.length, r.headers.get('content-type'), b.slice(4, 8).toString());
      }
    } catch (e) { console.log('stream ERR', href, e.message); }
  }

  const home = await call(ctx, 'discoveryHome', []);
  console.log('hero', home.sections[0].items.map((c) => c.title + ' img=' + (c.image || '').slice(0, 60)).join('\n'));
})();
