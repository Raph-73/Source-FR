#!/usr/bin/env node
/* Fixture check for Synthetiq-Module-Making-Kit/SushiScan (contract v4).
 * The live site is behind a Cloudflare challenge on this network, so parsing
 * and handler shapes are proven with the Nvel-fr fixtures instead. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const modulePath = path.join(root, 'Synthetiq-Module-Making-Kit', 'SushiScan', 'index.js');
const fixturesDir = path.join(__dirname, 'sushiscan-fixtures');
const fixture = (name) => fs.readFileSync(path.join(fixturesDir, name), 'utf8');
const plain = (value) => JSON.parse(JSON.stringify(value));

function response(body, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    body,
    contentType: 'text/html',
    bodyDropped: false,
    text: async () => body,
    json: async () => JSON.parse(body)
  };
}

function router(overrides = {}) {
  return async (url) => {
    const parsed = new URL(url);
    assert.equal(parsed.protocol, 'https:');
    assert.ok(/^(?:.*\.)?sushiscan\.(?:net|fr)$/.test(parsed.hostname), 'approved host ' + parsed.hostname);
    if (overrides.challenge) return response(fixture('challenge.html'), 403);
    if (parsed.pathname === '/catalogue/fixture-aurore/') return response(fixture('details.html'));
    if (parsed.pathname === '/catalogue/1-fixture-preff/') return response(fixture('details-prefixed.html'));
    if (parsed.pathname === '/catalogue/fixture-sansvisuel/') return response(fixture('details-nocover.html'));
    if (parsed.pathname === '/fixture-aurore-chapitre-3/') return response(fixture('chapter.html'));
    if (parsed.pathname === '/fixture-aurore-chapitre-2/') return response(fixture('chapter-fallback.html'));
    if (parsed.pathname === '/fixture-nebuleuse-chapitre-1/') return response(fixture('chapter-lazy.html'));
    if (parsed.pathname === '/catalogue/malformed/') return response(fixture('malformed.html'));
    if (parsed.searchParams.has('s')) {
      const q = parsed.searchParams.get('s') || '';
      if (/introuvable/i.test(q)) return response(fixture('search-empty.html'));
      if (/exclu/i.test(q)) return response(fixture('search-excluded.html'));
      if (/sansvisuel/i.test(q)) return response(fixture('search-noimage.html'));
      return response(fixture('search.html'));
    }
    if (parsed.pathname === '/' || parsed.pathname === '/catalogue/' || parsed.pathname === '/catalogue') {
      return response(fixture('home.html'));
    }
    throw new Error('Unexpected URL: ' + url);
  };
}

function load(fetchv2) {
  const source = fs.readFileSync(modulePath, 'utf8');
  const context = vm.createContext({
    URL, URLSearchParams, TextDecoder, TextEncoder, console, setTimeout, clearTimeout, fetchv2
  });
  context.globalThis = context;
  new vm.Script(source, { filename: modulePath }).runInContext(context);
  return context;
}

(async () => {
  const mod = load(router());

  const home = await mod.discoveryHome();
  assert.equal(home.sections.length, 1, 'one discovery section');
  const section = home.sections[0];
  assert.equal(section.id, 'latest');
  assert.equal(section.style, 'poster');
  assert.equal(section.viewAll.feedId, 'sushiscan-latest');
  assert.equal(section.items.length, 4, 'four catalogue cards');
  assert.deepEqual(plain(section.items).map((i) => i.id), ['fixture-aurore', 'fixture-boreal', 'fixture-badge', 'fixture-lazy']);

  const feed = await mod.discoveryFeed('sushiscan-latest', 1);
  assert.equal(feed.page, 1);
  assert.equal(typeof feed.hasMore, 'boolean');
  assert.equal(feed.items.length, 4);

  const search = await mod.searchResults('fixture');
  assert.ok(Array.isArray(search), 'search returns an array');
  assert.deepEqual(plain(search).map((i) => i.id), ['fixture-aurore', 'fixture-cendre', 'fixture-recueil']);
  assert.deepEqual(plain(await mod.searchResults('exclu')).map((i) => i.id), ['fixture-aurore'], 'unsafe series and foreign hosts are filtered');
  assert.deepEqual(plain(await mod.searchResults('introuvable')), [], 'empty search');
  assert.deepEqual(await mod.searchResults('sansvisuel').then((r) => r.length), 1, 'card without image still lists');

  const details = await mod.extractDetails('https://sushiscan.net/catalogue/fixture-aurore/');
  assert.equal(details.title, 'Fixture Aurore');
  assert.equal(details.status, 'Ongoing');
  assert.deepEqual(plain(details.genres), ['Aventure', 'Fantasy']);
  assert.match(details.image, /^https:\/\/sushiscan\.net\/wp-content\/uploads\//);
  assert.ok(!details.image.includes('?'));
  const bySlug = await mod.extractDetails('fixture-aurore');
  assert.equal(bySlug.href, details.href);

  const chapters = await mod.extractChapters(details.href);
  assert.equal(chapters.length, 6, 'six chapter rows');
  assert.equal(chapters[0].href, 'https://sushiscan.net/fixture-aurore-chapitre-1/');
  assert.equal(chapters[0].number, 1);
  assert.ok(chapters.every((c) => c.id && c.href && c.title && typeof c.number === 'number'));
  assert.equal((await mod.extractEpisodes(details.href)).length, 6, 'episode alias');

  const images = await mod.extractImages('https://sushiscan.net/fixture-aurore-chapitre-3/');
  assert.ok(Array.isArray(images) && images.length === 3, 'three image URLs');
  assert.ok(images.every((u) => typeof u === 'string' && /^https:\/\/c\.sushiscan\.net\//.test(u)));
  const lazy = await mod.extractImages('https://sushiscan.net/fixture-nebuleuse-chapitre-1/');
  assert.ok(lazy.length > 0 && typeof lazy[0] === 'string', 'lazy reader images');
  const fallback = await mod.extractImages('https://sushiscan.net/fixture-aurore-chapitre-2/');
  assert.ok(fallback.length > 0 && typeof fallback[0] === 'string', 'payload fallback images');

  await assert.rejects(() => mod.extractDetails('https://sushiscan.net/catalogue/malformed/'), /title is empty|invalid/);
  assert.equal(await mod.extractStreamUrl(), null);

  const blocked = load(router({ challenge: true }));
  assert.deepEqual(plain(await blocked.searchResults('fixture')), [], 'challenge search is empty');
  assert.deepEqual(plain(await blocked.discoveryHome()), { sections: [] }, 'challenge discovery is empty');

  console.log('ALL SUSHISCAN FIXTURE CHECKS PASSED');
})().catch((e) => { console.error('CHECK FAILED:', e.message); process.exit(1); });
