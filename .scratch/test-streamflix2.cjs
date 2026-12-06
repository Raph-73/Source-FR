const path = require('path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
const mod = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/StreamFlix/index.js');

(async () => {
  const ctx = loadModule(mod, { verbose: false });
  const step = async (name, fn, args, summarize) => {
    const t = Date.now();
    try {
      const out = await call(ctx, fn, args);
      console.log('\n==', name, '(' + (Date.now() - t) + 'ms)');
      console.log(summarize ? summarize(out) : JSON.stringify(out).slice(0, 900));
      return out;
    } catch (e) {
      console.log('\n==', name, 'ERROR', e.message);
      return null;
    }
  };

  await step('search rookie', 'searchResults', ['rookie'], (r) => r.map((c) => c.title + ' [' + c.href + ']').join(' | '));
  await step('search dune', 'searchResults', ['dune prophecy'], (r) => r.map((c) => c.title + ' [' + c.href + ']').join(' | '));
  await step('search bury', 'searchResults', ['bury the devil'], (r) => r.map((c) => c.title + ' [' + c.href + '] img=' + c.image).join(' | '));

  await step('eps rookie', 'extractEpisodes', ['tv-82856'], (e) => e.length + ' eps; seasons ' + [...new Set(e.map((x) => x.season))].join(',') + '; first ' + e[0].title + '; last s' + e[e.length - 1].season + 'e' + e[e.length - 1].number);
  await step('eps dune', 'extractEpisodes', ['tv-90228'], (e) => e.length + ' eps: ' + e.map((x) => 's' + x.season + 'e' + x.number + ' ' + x.title).join(' | ').slice(0, 400));

  for (const [name, href] of [
    ['stream bury', 'movie-1432706'],
    ['stream dune S1E1', 'tv-90228-s1e1'],
    ['stream OB default', 'tv-100757'],
    ['stream matrix (absent)', 'movie-603']
  ]) {
    const s = await step(name, 'extractStreamUrl', [href], (o) => JSON.stringify({ url: o.url, q: o.quality, err: o.error }).slice(0, 500));
    if (s && s.url) {
      try {
        const r = await fetch(s.url, { headers: { 'User-Agent': 'ExoPlayerLib/2.19.1 (Linux; Android 13)', Range: 'bytes=0-2047' }, signal: AbortSignal.timeout(40000) });
        const b = Buffer.from(await r.arrayBuffer());
        console.log('   probe', r.status, b.length + 'b', r.headers.get('content-type'), [...b.slice(4, 8)].toString());
      } catch (e) { console.log('   probe ERR', e.message); }
    }
  }

  await step('details matrix', 'extractDetails', ['movie-603'], (d) => JSON.stringify({ title: d.title, year: d.year, genres: d.genres, duration: d.duration }).slice(0, 400));
})();
