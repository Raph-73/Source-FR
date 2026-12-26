#!/usr/bin/env node
// Scratch verification for MetaFlix 1.0.0-beta.10: TV-safe home (hero/poster
// only, 6 sections, 6 hero cards with synopsis, 10 cards per row) plus the
// beta.9 fallbacks, and the stream/search/episode regressions.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadModule, call } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
const MODULE = path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js');
const source = fs.readFileSync(MODULE, 'utf8');
let failures = 0;
function check(name, ok, extra) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' — ' + extra : ''));
  if (!ok) failures++;
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
function jsonRes(status, data) {
  return { status, headers: { 'content-type': 'application/json' }, body: '', text: async () => '', json: async () => data };
}
function loadFake(fetchImpl) {
  const sandbox = { console, globalThis: {}, setTimeout };
  sandbox.globalThis.fetchv2 = fetchImpl;
  const ctx = vm.createContext(sandbox);
  vm.runInContext('var fetchv2 = globalThis.fetchv2;', ctx);
  vm.runInContext(source, ctx, { filename: 'module.js', timeout: 5000 });
  return ctx;
}
async function invoke(ctx, fn, args) {
  const expr = `(async () => { try { const out = await globalThis.${fn}.apply(null, ${JSON.stringify(args)}); return JSON.stringify({ ok: out === undefined ? null : out }); } catch (e) { return JSON.stringify({ err: String(e && e.message ? e.message : e) }); } })()`;
  return JSON.parse(await vm.runInContext(expr, ctx, { timeout: 30000 }));
}
function homeFixture(n) {
  const sections = [];
  for (let s = 0; s < n; s++) {
    const items = [];
    for (let i = 0; i < 24; i++) {
      items.push({ id: 1000 + s * 100 + i, type: i % 2 ? 'tv' : 'movie', title: 'Titre ' + s + '-' + i, poster_path: '/p' + s + i + '.jpg', overview: 'Un resume assez long pour la carte hero numero ' + i + '.', vote_average: 7.5, release_date: '2020-01-01' });
    }
    sections.push({ key: s === 0 ? 'hero' : (s === 1 ? 'trending' : 'sec' + s), title: 'Section ' + s, layout: s === 0 ? 'spotlight' : (s === 1 ? 'top' : undefined), items });
  }
  return sections;
}

async function fakeTests() {
  // a. Happy path: hero/poster only, 6 sections, hero 6 with synopsis, rows 10.
  {
    const calls = [];
    const opts = [];
    const fetchImpl = async (url, headers, method, body, options) => {
      calls.push(url);
      opts.push(options || {});
      if (url === 'https://metaflix.app/api/home') return jsonRes(200, homeFixture(13));
      if (url.indexOf('metaflix.live/status.json') !== -1) throw new Error('directory must not be called');
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const t0 = Date.now();
    const h = (await invoke(ctx, 'discoveryHome', [])).ok || {};
    const ms = Date.now() - t0;
    const bytes = Buffer.byteLength(JSON.stringify(h));
    const secs = h.sections || [];
    check('fake happy path: 6 sections', secs.length === 6, secs.length);
    check('fake happy path: hero + poster only', secs.every((s) => s.style === 'hero' || s.style === 'poster') && secs[0].style === 'hero', secs.map((s) => s.style).join(','));
    check('fake happy path: hero 6 / rows 10', secs[0].items.length === 6 && secs.slice(1).every((s) => s.items.length === 10), secs.map((s) => s.items.length).join(','));
    check('fake happy path: hero cards carry a synopsis, rows do not', secs[0].items.every((c) => typeof c.description === 'string' && c.description.length > 0) && secs.slice(1).every((s) => s.items.every((c) => c.description === undefined)));
    check('fake happy path: no directory request', calls.every((u) => u.indexOf('metaflix.live') === -1), calls.join(' | '));
    check('fake happy path: payload under 25 KB', bytes < 25000, bytes);
    check('fake happy path: home fetch passes maxBytesHint', opts.some((o) => o.maxBytesHint >= 262144), JSON.stringify(opts));
    check('fake happy path: under 5 s', ms < 5000, ms + ' ms');
  }

  // b. Home fails: directory publishes a new host, retry succeeds there.
  {
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      if (url === 'https://metaflix.app/api/home') return jsonRes(500, { error: 'down' });
      if (url === 'https://metaflix.live/status.json') return jsonRes(200, { current: 'new.example' });
      if (url === 'https://new.example/api/home') return jsonRes(200, homeFixture(4));
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const h = (await invoke(ctx, 'discoveryHome', [])).ok || {};
    check('fake dead home + new host: sections via directory', (h.sections || []).length === 4, (h.sections || []).length);
    check('fake dead home + new host: directory read once', calls.filter((u) => u.indexOf('status.json') !== -1).length === 1);
  }

  // c. Home 500 and directory down: catalogue fallback still builds poster rows.
  {
    const fetchImpl = async (url) => {
      if (url === 'https://metaflix.app/api/home') return jsonRes(503, {});
      if (url.indexOf('status.json') !== -1) throw new Error('fetch failed: hostname could not be resolved');
      if (url.indexOf('/api/catalog') !== -1) {
        const kind = /kind=movie/.test(url) ? 'movie' : 'tv';
        const items = [];
        for (let i = 0; i < 25; i++) items.push({ id: 500 + i, type: kind, title: kind + ' ' + i, poster_path: '/p' + i + '.jpg' });
        return jsonRes(200, { items, totalPages: 3 });
      }
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const t0 = Date.now();
    const h = (await invoke(ctx, 'discoveryHome', [])).ok || {};
    const ms = Date.now() - t0;
    const secs = h.sections || [];
    check('fake home 503 + dead directory: 3 fallback sections', secs.length === 3, secs.map((s) => s.id).join(','));
    check('fake fallback: poster only, limits 10/8/8', secs.every((s) => s.style === 'poster') && secs[0] && secs[0].items.length === 10 && secs[1] && secs[1].items.length === 8 && secs[2] && secs[2].items.length === 8, secs.map((s) => s.items && s.items.length).join(','));
    check('fake fallback within 5 s budget', ms < 5000, ms + ' ms');
  }

  // d. Home 429: still tries the catalogue fallback (was an early empty return).
  {
    const fetchImpl = async (url) => {
      if (url === 'https://metaflix.app/api/home') return jsonRes(429, {});
      if (url.indexOf('status.json') !== -1) return jsonRes(503, {});
      if (url.indexOf('/api/catalog') !== -1) {
        const kind = /kind=movie/.test(url) ? 'movie' : 'tv';
        return jsonRes(200, { items: [{ id: 9, type: kind, title: 'T ' + kind, poster_path: '/x.jpg' }], totalPages: 1 });
      }
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const h = (await invoke(ctx, 'discoveryHome', [])).ok || {};
    check('fake home 429: catalogue fallback used', (h.sections || []).length === 3, (h.sections || []).length);
  }

  // e. Two simultaneous home calls share one request.
  {
    let homeCalls = 0;
    const fetchImpl = async (url) => {
      if (url === 'https://metaflix.app/api/home') { homeCalls++; await sleep(120); return jsonRes(200, homeFixture(3)); }
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const [a, b] = await Promise.all([invoke(ctx, 'discoveryHome', []), invoke(ctx, 'discoveryHome', [])]);
    check('fake shared in-flight home: one site call for two handlers', homeCalls === 1 && ((a.ok || {}).sections || []).length === 3 && ((b.ok || {}).sections || []).length === 3, homeCalls);
  }

  // f. Directory failing on search: guard retries with the newly published host.
  {
    const fetchImpl = async (url) => {
      if (url.indexOf('https://metaflix.app/api/search') === 0) throw new Error('fetch failed: hostname could not be resolved');
      if (url === 'https://metaflix.live/status.json') return jsonRes(200, { current: 'moved.example' });
      if (url.indexOf('https://moved.example/api/search') === 0) return jsonRes(200, { items: [{ id: 603, type: 'movie', title: 'Matrix', poster_path: '/m.jpg' }] });
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const out = await invoke(ctx, 'searchResults', ['matrix']);
    const list = out.ok || [];
    check('fake search network failure: directory refresh and retry', Array.isArray(list) && list.length === 1 && list[0].title === 'Matrix', out.err || JSON.stringify(list).slice(0, 80));
  }
}

async function liveTests() {
  const ctx = loadModule(MODULE, { verbose: false });
  const t0 = Date.now();
  const h = await call(ctx, 'discoveryHome', [], 15000);
  const ms = Date.now() - t0;
  const secs = h.sections || [];
  const bytes = Buffer.byteLength(JSON.stringify(h));
  console.log('[live] home', ms + 'ms', secs.length, 'sections', bytes, 'bytes', secs.map((s) => s.id + ':' + s.items.length).join(' '));
  check('live home: 6 sections', secs.length === 6, secs.length);
  check('live home: payload under 25 KB', bytes < 25000, bytes);
  check('live home: ids unique, hero + poster only', new Set(secs.map((s) => s.id)).size === secs.length && secs.every((s) => s.style === 'hero' || s.style === 'poster') && secs[0].style === 'hero');
  check('live home: hero 6 with synopsis, rows 10', secs[0].items.length === 6 && secs[0].items.every((c) => typeof c.description === 'string' && c.description.length > 0) && secs.slice(1).every((s) => s.items.length === 10));
  check('live home: every card has href, title, image', secs.every((s) => s.items.every((c) => c.href && c.title && c.image)));
  check('live home: viewAll feed ids present on feed rows', secs.filter((s) => s.id !== 'hero' && s.id !== 'noel').every((s) => s.viewAll && s.viewAll.mode === 'feed' && s.viewAll.feedId === s.id));

  const feed = await call(ctx, 'discoveryFeed', ['trending', 1], 15000);
  check('live feed trending: cards returned', Array.isArray(feed.items) && feed.items.length > 0 && feed.items.every((c) => c.href && c.title), (feed.items || []).length);

  const s = await call(ctx, 'searchResults', ['matrix'], 15000);
  check('live search matrix', Array.isArray(s) && s.length > 0 && s[0].title === 'Matrix', (s || []).length);

  const d = await call(ctx, 'extractDetails', ['tv-1396'], 15000);
  check('live details tv: VF metadata', d.languages && d.languages.length === 1 && d.languages[0] === 'VF' && d.isMovie === false && d.episodeCount > 0, JSON.stringify({ languages: d.languages, isMovie: d.isMovie, episodeCount: d.episodeCount }));
  const dm = await call(ctx, 'extractDetails', ['movie-603'], 15000);
  check('live details movie: isMovie true + VF', dm.isMovie === true && dm.languages && dm.languages[0] === 'VF');

  const e = await call(ctx, 'extractEpisodes', ['tv-1396'], 20000);
  check('live episodes: 62 Breaking Bad episodes', e.length === 62, e.length);
  check('live episodes: flags + episodeNumber on every row', e.every((x) => x.subAvailable === false && x.dubAvailable === true && x.episodeNumber === x.number), JSON.stringify(e[0]));
  const em = await call(ctx, 'extractEpisodes', ['movie-603'], 15000);
  check('live movie episode: isMovie + flags', em.length === 1 && em[0].isMovie === true && em[0].subAvailable === false && em[0].dubAvailable === true && em[0].episodeNumber === 1, JSON.stringify(em[0]));

  const st = await call(ctx, 'extractStreamUrl', ['movie-603'], 30000);
  check('live stream movie-603: playable reader returned', !!(st && st.url && (st.streamType === 'mp4' || st.streamType === 'hls')), (st && st.streamType) + ' ' + (st && st.quality));
  const st2 = await call(ctx, 'extractStreamUrl', ['tv-1396-s1e1'], 30000);
  check('live stream tv-1396-s1e1: playable reader returned', !!(st2 && st2.url && (st2.streamType === 'mp4' || st2.streamType === 'hls')), (st2 && st2.streamType) + ' subs=' + ((st2 && st2.subtitles) || []).length);
}

(async () => {
  await fakeTests();
  await liveTests();
  if (failures) { console.log('VERIFY10 FAILURES', failures); process.exitCode = 1; }
  else console.log('VERIFY10 ALL PASS');
})().catch((e) => { console.error('VERIFY10 FAIL', e); process.exitCode = 1; });
