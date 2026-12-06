const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');

const dir = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/NovelFrance');
const sourcePath = path.join(dir, 'index.js');
const manifest = require(path.join(dir, 'module.json'));
const ctx = loadModule(sourcePath, { verbose: false });

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log('PASS ' + message);
}

async function expectError(promise, pattern, message) {
  try {
    await promise;
  } catch (error) {
    assert(pattern.test(String(error && error.message ? error.message : error)), message);
    return;
  }
  throw new Error(message + ' (no error thrown)');
}

async function imageMagic(url) {
  const response = await fetch(url, {
    headers: manifest.config.streamHeaders,
    signal: AbortSignal.timeout(30000)
  });
  const bytes = Buffer.from(await response.arrayBuffer());
  const valid = bytes.subarray(0, 3).toString('hex') === 'ffd8ff' ||
    bytes.subarray(0, 4).toString('hex') === '89504e47' ||
    (bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP');
  assert(response.ok && valid, 'real cover bytes: ' + url.split('/').pop() + ' (' + bytes.length + ' bytes)');
}

function mockContext(handler) {
  const sandbox = { console: { log() {}, warn() {}, error() {} }, globalThis: {} };
  sandbox.globalThis.fetchv2 = handler;
  const context = vm.createContext(sandbox);
  vm.runInContext('var fetchv2 = globalThis.fetchv2;', context);
  vm.runInContext(fs.readFileSync(sourcePath, 'utf8'), context, { filename: 'novelfrance-mock.js' });
  return context;
}

function jsonResponse(data) {
  return { ok: true, status: 200, body: '', json: async () => data };
}

(async () => {
  assert(manifest.contentType === 'text', 'manifest declares the text reader');
  assert(manifest.contractVersion === 4 && manifest.config.capabilities.discovery_v1 === true,
    'contract v4 discovery is enabled');

  const soloSearch = await call(ctx, 'searchResults', ['solo leveling', 1], 20000);
  assert(Array.isArray(soloSearch) && soloSearch.length > 0, 'live search returns cards');
  const soloCard = soloSearch.find(item => item.title === 'Solo Leveling');
  assert(soloCard && soloCard.href && soloCard.image, 'Solo Leveling card and cover');
  await imageMagic(soloCard.image);

  const soloSearchPage2 = await call(ctx, 'searchResults', ['solo leveling', 2], 20000);
  assert(Array.isArray(soloSearchPage2), 'search page 2 returns an array');
  assert(!soloSearchPage2.some(item => soloSearch.some(first => first.href === item.href)),
    'search page 2 does not repeat page 1');

  const details = await call(ctx, 'extractDetails', [soloCard.href], 20000);
  assert(/solo\s*leveling/i.test(details.title), 'live details title');
  assert(details.description && details.description.length > 20, 'live details synopsis');
  assert(details.image && !details.backdrop, 'portrait artwork without backdrop');
  assert(Number(details.chapterCount) === 270, 'details report 270 chapters');
  await imageMagic(details.image);

  const chapters = await call(ctx, 'extractChapters', [soloCard.href], 120000);
  assert(chapters.length === 270, '270 live chapter entries');
  assert(chapters[0].number === 1 && chapters.at(-1).number === 270, 'live chapter range 1-270');
  assert(chapters.every((chapter, index) => index === 0 || chapter.number >= chapters[index - 1].number),
    'live chapters are ascending');
  assert(new Set(chapters.map(chapter => chapter.href)).size === chapters.length, 'live chapter hrefs are unique');
  assert(chapters.every(chapter => /^https:\/\/novelfrance\.fr\/novel\//.test(chapter.href)),
    'chapter hrefs use canonical absolute URLs');

  const firstText = await call(ctx, 'extractText', [chapters[0].href], 30000);
  assert(typeof firstText === 'string' && firstText.length > 5000, 'chapter 1 returns substantial plain text');
  assert(firstText.split('\n\n').length >= 150, 'chapter 1 preserves paragraph breaks');
  assert(!/améliorez votre expérience de lecture en supprimant les publicités/i.test(firstText),
    'advertising paragraph is removed');
  assert(!/<[^>]+>/.test(firstText), 'chapter text contains no HTML tags');

  const secondText = await call(ctx, 'extractText', [chapters[1].href], 30000);
  assert(typeof secondText === 'string' && secondText.length > 1000, 'chapter 2 returns text');
  assert(secondText !== firstText, 'chapter 2 is a distinct chapter');

  const resolvedDetails = await call(ctx, 'extractDetails', ['https://novelfrance.fr/novel/solo-leveling'], 20000);
  assert(resolvedDetails.title === details.title, 'URL-resolved novel id is accepted');
  const resolvedText = await call(ctx, 'extractText', [chapters[0].href], 30000);
  assert(resolvedText === firstText, 'absolute chapter URL is passed through correctly');

  const shadowSearch = await call(ctx, 'searchResults', ['shadow slave', 1], 20000);
  const shadowCard = shadowSearch.find(item => /shadow\s*slave/i.test(item.title));
  assert(shadowCard, 'Shadow Slave is found for the long-pagination check');
  const shadowDetails = await call(ctx, 'extractDetails', [shadowCard.href], 20000);
  assert(Number(shadowDetails.chapterCount) >= 3000, 'Shadow Slave has at least 3,000 chapters');
  const shadowChapters = await call(ctx, 'extractChapters', [shadowCard.href], 180000);
  assert(shadowChapters.length === Number(shadowDetails.chapterCount), 'long chapter list is complete');
  assert(shadowChapters[0].number === 0, 'long chapter list starts at source chapter 0');
  assert(shadowChapters.every((chapter, index) => index === 0 || chapter.number >= shadowChapters[index - 1].number),
    'long chapter list is ascending');
  assert(new Set(shadowChapters.map(chapter => chapter.href)).size === shadowChapters.length,
    'long chapter list has no duplicate hrefs');

  const home = await call(ctx, 'discoveryHome', [], 15000);
  assert(home.sections.length === 1 && home.sections[0].items.length > 0, 'discovery home returns a catalogue section');
  const seed = home.sections[0].items;
  assert(new Set(seed.map(item => item.href)).size === seed.length, 'discovery seed is unique');
  const feed = await call(ctx, 'discoveryFeed', ['catalogue', 1], 15000);
  assert(feed.page === 1 && Array.isArray(feed.items) && typeof feed.hasMore === 'boolean',
    'discovery feed returns a valid page');
  assert(!feed.items.some(item => seed.some(first => first.href === item.href)),
    'discovery feed does not repeat the seed');
  const invalidFeed = await call(ctx, 'discoveryFeed', ['unknown', 1], 15000);
  assert(invalidFeed.items.length === 0 && invalidFeed.hasMore === false, 'unknown discovery feed is empty');

  const now = Date.now();
  const mockChapters = [];
  for (let number = 1; number <= 205; number++) {
    mockChapters.push({
      slug: 'chapitre-' + number,
      chapterNumber: number,
      title: 'Chapitre ' + number,
      isPremium: number === 1 || number === 2 || number === 3,
      freeAt: number === 1 ? null : number === 2 ? new Date(now + 86400000).toISOString() : new Date(now - 86400000).toISOString()
    });
  }
  const mockCtx = mockContext(async url => {
    const parsed = new URL(url);
    assert(parsed.pathname === '/api/chapters/mock-novel', 'mock requests the chapter-list API');
    const skip = Number(parsed.searchParams.get('skip'));
    const page = mockChapters.slice(skip, skip + 100).reverse();
    return jsonResponse({ chapters: page, total: mockChapters.length, hasMore: skip + 100 < mockChapters.length });
  });
  const filtered = await call(mockCtx, 'extractChapters', ['https://novelfrance.fr/novel/mock-novel'], 20000);
  assert(filtered.length === 203, 'premium filtering keeps 203 of 205 chapters');
  assert(filtered[0].number === 3 && filtered.at(-1).number === 205, 'past premium chapter is included and sorting is ascending');
  assert(!filtered.some(chapter => chapter.number === 1 || chapter.number === 2),
    'null and future freeAt chapters are excluded');

  for (const [number, locked] of [[1, true], [2, true], [3, false]]) {
    const textCtx = mockContext(async () => jsonResponse({
      chapter: {
        isPremium: true,
        freeAt: number === 1 ? null : number === 2 ? new Date(now + 86400000).toISOString() : new Date(now - 86400000).toISOString(),
        paragraphs: [{ index: 0, content: 'Texte accessible' }]
      }
    }));
    if (locked) {
      await expectError(call(textCtx, 'extractText', ['https://novelfrance.fr/novel/mock-novel/chapitre-' + number], 10000),
        /verrouillé/i, 'direct text access refuses locked chapter ' + number);
    } else {
      const text = await call(textCtx, 'extractText', ['https://novelfrance.fr/novel/mock-novel/chapitre-' + number], 10000);
      assert(text === 'Texte accessible', 'direct text access allows expired premium chapter');
    }
  }

  const paragraphCtx = mockContext(async () => jsonResponse({
    chapter: {
      isPremium: false,
      paragraphs: [
        { index: 2, content: 'Fin &amp; suite' },
        { index: 1, content: 'Améliorez votre expérience de lecture en supprimant les publicités' },
        { index: 0, content: '<p>Début</p>' }
      ]
    }
  }));
  const cleaned = await call(paragraphCtx, 'extractText', ['https://novelfrance.fr/novel/mock-novel/chapitre-4'], 10000);
  assert(cleaned === 'Début\n\nFin & suite', 'paragraph order, HTML cleaning and promo filtering work together');

  const unsafeDetailsCtx = mockContext(async () => jsonResponse({ novel: { title: 'Test', genres: [{ name: 'NSFW' }] } }));
  await expectError(call(unsafeDetailsCtx, 'extractDetails', ['https://novelfrance.fr/novel/unsafe'], 10000),
    /explicite/i, 'direct details access rejects explicit metadata');
  const unsafeTextCtx = mockContext(async () => jsonResponse({
    chapter: { novel: { title: 'Hentai Test' }, paragraphs: [{ index: 0, content: 'Blocked' }] }
  }));
  await expectError(call(unsafeTextCtx, 'extractText', ['https://novelfrance.fr/novel/unsafe/chapitre-1'], 10000),
    /explicite/i, 'direct text access rejects an explicit novel');

  console.log('NOVELFRANCE LOCAL CHECKS PASSED. Physical-device text reading remains unverified.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
