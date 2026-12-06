const path = require('path');
const { loadModule, call } = require(path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const MODULE = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/Mugiwara/index.js');

const ctx = loadModule(MODULE);

let last = Date.now();
let maxGap = 0;
const hb = setInterval(() => {
  const t = Date.now();
  const gap = t - last;
  if (gap > maxGap) maxGap = gap;
  last = t;
}, 10);

async function timed(label, fn) {
  const t0 = Date.now();
  let out, err = null;
  try { out = await fn(); } catch (e) { err = e && e.message; }
  const ms = Date.now() - t0;
  let detail = '';
  if (out && out.sections) detail = out.sections.map(s => s.id + ':' + (s.items ? s.items.length : 0)).join(' ');
  else if (out && out.items) detail = 'items:' + out.items.length;
  else if (out && out.title) detail = String(out.title).slice(0, 40);
  else if (out && out.episodes) detail = 'eps:' + out.episodes.length;
  else if (out && out.quality) detail = out.quality + ' intro:' + JSON.stringify(out.intro) + ' outro:' + JSON.stringify(out.outro);
  else if (out && out.error) detail = 'error:' + out.error.message;
  console.log(`${label.padEnd(34)} ${String(ms).padStart(6)} ms  ${detail}${err ? ' THROWN ' + err : ''}`);
}

(async () => {
  await timed('discoveryHome', () => call(ctx, 'discoveryHome', []));
  await timed('discoveryFeed top p1', () => call(ctx, 'discoveryFeed', ['top', 1]));
  await timed('search one piece', () => call(ctx, 'searchResults', ['one piece']));
  await timed('details one-piece', () => call(ctx, 'extractDetails', ['https://www.mugiwara-no-streaming.com/catalogue/one-piece']));
  await timed('episodes one-piece', () => call(ctx, 'extractEpisodes', ['https://www.mugiwara-no-streaming.com/catalogue/one-piece']));
  await timed('play s1e1 sub (cold)', () => call(ctx, 'extractStreamUrl', ['https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison1#ep-1', 'sub']));
  await timed('play s1e1 sub (warm)', () => call(ctx, 'extractStreamUrl', ['https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison1#ep-1', 'sub']));
  await timed('play s1e1 dub (warm)', () => call(ctx, 'extractStreamUrl', ['https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison1#ep-1', 'dub']));
  await timed('play s2e1 sub (cold chain)', () => call(ctx, 'extractStreamUrl', ['https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison2#ep-1', 'sub']));
  clearInterval(hb);
  console.log('max event-loop gap while running:', maxGap, 'ms');
})();
