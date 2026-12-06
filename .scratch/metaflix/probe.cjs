#!/usr/bin/env node
// Scratch probe for the Metaflix module (not part of the kit release).
const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const ctx = loadModule(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js'), { verbose: false });

async function main() {
  const t0 = Date.now();
  const cards = await call(ctx, 'searchResults', ['Better Call Saul'], 15000);
  console.log('search', Date.now() - t0, 'ms', cards.length, 'cards');
  console.log(JSON.stringify(cards.slice(0, 3), null, 1));
  const id = cards[0].href;

  const t1 = Date.now();
  const details = await call(ctx, 'extractDetails', [id], 15000);
  console.log('details', Date.now() - t1, 'ms');
  console.log(JSON.stringify(details, null, 1).slice(0, 900));

  const t2 = Date.now();
  const eps = await call(ctx, 'extractEpisodes', [id], 30000);
  console.log('episodes', Date.now() - t2, 'ms', eps.length);
  console.log(JSON.stringify(eps.slice(0, 2)));

  const t3 = Date.now();
  const s = await call(ctx, 'extractStreamUrl', [eps[0].href, 'dub'], 25000);
  console.log('stream', Date.now() - t3, 'ms');
  console.log(JSON.stringify(s, null, 1).slice(0, 2400));

  const t4 = Date.now();
  const home = await call(ctx, 'discoveryHome', [], 10000);
  console.log('home', Date.now() - t4, 'ms', home.sections && home.sections.length, 'sections');
  for (const sec of home.sections || []) console.log(' -', sec.id, sec.style, sec.items.length, sec.viewAll ? sec.viewAll.feedId : '');

  const t5 = Date.now();
  const feed = await call(ctx, 'discoveryFeed', ['recent', 2], 12000);
  console.log('feed recent p2', Date.now() - t5, 'ms', feed.items.length, 'hasMore', feed.hasMore);
}
main().catch(e => { console.error('PROBE FAIL', e); process.exitCode = 1; });
