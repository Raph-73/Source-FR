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
      console.log(summarize ? summarize(out) : JSON.stringify(out).slice(0, 1200));
      return out;
    } catch (e) {
      console.log('\n==', name, 'ERROR', e.message);
      return null;
    }
  };

  await step('search odyssee', 'searchResults', ['odyssee'], (r) => r.length + ' results: ' + r.slice(0, 4).map((c) => c.title + ' [' + c.href + ']').join(' | '));
  await step('search accented', 'searchResults', ["L'Odyssée"], (r) => r.length + ' results: ' + r.slice(0, 4).map((c) => c.title).join(' | '));
  await step('search outer', 'searchResults', ['outer banks'], (r) => r.length + ' results: ' + r.map((c) => c.title + ' [' + c.href + ']').join(' | '));
  await step('search empty', 'searchResults', [''], (r) => r.length + ' results: ' + r.slice(0, 3).map((c) => c.title).join(' | '));

  await step('details movie', 'extractDetails', ['movie-1368337'], (d) => JSON.stringify(d));
  await step('details tv', 'extractDetails', ['tv-100757'], (d) => JSON.stringify({ title: d.title, seasons: d.seasons, genres: d.genres, img: d.image, banner: d.banner }));

  const eps = await step('episodes OB', 'extractEpisodes', ['tv-100757'], (e) => e.length + ' eps; seasons ' + [...new Set(e.map((x) => x.season))].join(',') + '; first ' + JSON.stringify(e[0]) + '; last ' + JSON.stringify(e[e.length - 1]));

  for (const [name, href] of [
    ['stream odyssey', 'movie-1368337'],
    ['stream OB S1E1', 'tv-100757-s1e1'],
    ['stream OB S1E3', 'tv-100757-s1e3']
  ]) {
    const s = await step(name, 'extractStreamUrl', [href], (o) => JSON.stringify({
      url: o.url, streamType: o.streamType, quality: o.quality,
      streams: (o.streams || []).length, qualities: o.qualities, err: o.error
    }).slice(0, 800));
    if (s && s.url) {
      try {
        const r = await fetch(s.url, { headers: { 'User-Agent': 'ExoPlayerLib/2.19.1 (Linux; Android 13)', Range: 'bytes=0-2047' }, signal: AbortSignal.timeout(40000) });
        const b = Buffer.from(await r.arrayBuffer());
        console.log('   probe', r.status, b.length + 'b', r.headers.get('content-type'), [...b.slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(' '), 'ff=' + /ff=[^&]+/.test(s.url));
      } catch (e) {
        console.log('   probe ERR', e.message);
      }
    }
  }

  await step('discovery home', 'discoveryHome', [], (h) => h.sections.map((s) => s.id + '(' + s.style + ')' + s.items.length).join(' | '));
  await step('feed rating', 'discoveryFeed', ['movies_rating', 1], (f) => 'items ' + f.items.length + ' page ' + f.page + ' hasMore ' + f.hasMore + ' first ' + (f.items[0] && f.items[0].title));
  await step('feed recent p2', 'discoveryFeed', ['series_recent', 2], (f) => 'items ' + f.items.length + ' page ' + f.page + ' hasMore ' + f.hasMore);
})();
