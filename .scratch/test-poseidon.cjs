const path = require('path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');

const dir = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/PoseidonScan');
const manifest = require(path.join(dir, 'module.json'));
const ctx = loadModule(path.join(dir, 'index.js'), { verbose: false });

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log('PASS ' + message);
}

async function imageMagic(url, headers) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  const bytes = Buffer.from(await response.arrayBuffer());
  const magic = bytes.subarray(0, 16).toString('hex');
  const valid = magic.startsWith('ffd8ff') || magic.startsWith('89504e47') ||
    (magic.startsWith('52494646') && bytes.subarray(8, 12).toString('ascii') === 'WEBP');
  assert(response.ok && valid, 'real image bytes: ' + url.split('/').pop() + ' (' + bytes.length + ' bytes)');
}

(async () => {
  const search = await call(ctx, 'searchResults', ['pick me up', 1], 15000);
  assert(Array.isArray(search) && search.length > 0, 'search returns cards');
  const card = search.find(item => /pick me up/i.test(item.title));
  assert(card && card.image, 'exact title and cover');
  await imageMagic(card.image, manifest.config.streamHeaders);

  for (const query of ['one', 'solo', 'romance']) {
    const results = await call(ctx, 'searchResults', [query, 1], 15000);
    assert(results.length > 0 && results[0].image, 'search cover present for ' + query);
    await imageMagic(results[0].image, manifest.config.streamHeaders);
  }

  const details = await call(ctx, 'extractDetails', [card.href], 20000);
  assert(details.title === 'Pick Me Up', 'details title');
  assert(details.description && details.description !== '$1d', 'usable synopsis from JSON-LD');
  assert(details.image && !details.backdrop, 'portrait artwork without backdrop');

  const chapters = await call(ctx, 'extractChapters', [card.href], 20000);
  assert(chapters.length === 227, '227 currently free chapters');
  assert(chapters[0].number === 1 && chapters.at(-1).number === 227, 'ascending free chapter range');
  assert(!chapters.some(chapter => chapter.number === 228 || chapter.number === 229), 'locked premium chapters excluded');
  assert(new Set(chapters.map(chapter => chapter.href)).size === chapters.length, 'chapter hrefs unique');

  const resolved = await call(ctx, 'extractDetails', ['https://poseidon-scans.net/serie/pick-me-up-2334'], 20000);
  assert(resolved.title === details.title, 'URL-resolved series id accepted');

  for (const chapter of [chapters[0], chapters[1]]) {
    const images = await call(ctx, 'extractImages', [chapter.href], 20000);
    assert(Array.isArray(images) && images.length > 1, 'chapter ' + chapter.number + ' image list');
    assert(new Set(images).size === images.length, 'chapter ' + chapter.number + ' images unique');
    await imageMagic(images[0], manifest.config.streamHeaders);
    await imageMagic(images.at(-1), manifest.config.streamHeaders);
  }

  let blocked = false;
  try {
    await call(ctx, 'extractImages', ['https://poseidon-scans.net/serie/pick-me-up-2334/chapter/229'], 20000);
  } catch (_) { blocked = true; }
  assert(blocked, 'locked chapter refuses image extraction');

  const page2 = await call(ctx, 'searchResults', ['pick me up', 2], 15000);
  assert(page2.length > 0 && !page2.some(item => search.some(first => first.href === item.href)), 'search page 2 has no duplicates');

  const home = await call(ctx, 'discoveryHome', [], 15000);
  const seed = home.sections[0].items;
  assert(seed.length === 20 && new Set(seed.map(item => item.href)).size === 20, 'discovery home has 20 unique cards');
  const feed = await call(ctx, 'discoveryFeed', ['poseidon-all', 1], 15000);
  assert(feed.items.length === 20 && typeof feed.hasMore === 'boolean', 'discovery feed page 1');
  assert(!feed.items.some(item => seed.some(first => first.href === item.href)), 'feed does not repeat home seed');

  console.log('POSEIDON LOCAL CHECKS PASSED. Physical-device reading remains unverified.');
})().catch(error => { console.error(error); process.exit(1); });
