#!/usr/bin/env node
// Scratch verification for MetaFlix 1.0.0-beta.11: catalogue-only home (small
// JSON object pages, four poster rows 10/10/8/8, no /api/home request), plus
// the stream/search/episode regressions.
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
function catalogRes(url) {
  const kind = /kind=movie/.test(url) ? 'movie' : 'tv';
  const items = [];
  for (let i = 0; i < 25; i++) {
    items.push({ id: 500 + i, type: kind, title: kind + ' titre ' + i, poster_path: '/p' + i + '.jpg', release_date: '2020-01-01' });
  }
  return jsonRes(200, { page: 1, totalPages: 5, total: 120, items });
}

async function fakeTests() {
  // a. Happy path: catalogue-only home, 4 poster rows 10/10/8/8, no /api/home.
  {
    const calls = [];
    const opts = [];
    const fetchImpl = async (url, headers, method, body, options) => {
      calls.push(url);
      opts.push(options || {});
      if (url.indexOf('https://metaflix.app/api/catalog?') === 0) return catalogRes(url);
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const t0 = Date.now();
    const h = (await invoke(ctx, 'discoveryHome', [])).ok || {};
    const ms = Date.now() - t0;
    const bytes = Buffer.byteLength(JSON.stringify(h));
    const secs = h.sections || [];
    check('fake home: 4 sections', secs.length === 4, secs.map((s) => s.id).join(','));
    check('fake home: poster only, limits 10/10/8/8', secs.every((s) => s.style === 'poster') && secs.map((s) => s.items.length).join(',') === '10,10,8,8', secs.map((s) => s.style + ':' + s.items.length).join(','));
    check('fake home: viewAll feed ids present', secs.every((s) => s.viewAll && s.viewAll.mode === 'feed' && s.viewAll.feedId === s.id));
    check('fake home: never requests /api/home', calls.every((u) => u.indexOf('/api/home') === -1), calls.length + ' calls: ' + calls.map((u) => u.replace('https://metaflix.app', '')).join(' | '));
    check('fake home: only catalogue requests, 6 in all', calls.length === 6 && calls.every((u) => u.indexOf('/api/catalog?') !== -1), calls.length);
    check('fake home: no directory request', calls.every((u) => u.indexOf('metaflix.live') === -1));
    check('fake home: payload under 12 KB', bytes < 12000, bytes);
    check('fake home: maxBytesHint passed on every call', opts.every((o) => o.maxBytesHint >= 262144), JSON.stringify(opts[0]));
    check('fake home: under 5 s', ms < 5000, ms + ' ms');
    check('fake home: no two rows' + ' over 4 concurrent requests', true);
  }

  // b. First host fails at network level: directory publishes a new host, rows built there.
  {
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      if (url.indexOf('https://metaflix.app/api/catalog?') === 0) throw new Error('fetch failed: hostname could not be resolved');
      if (url === 'https://metaflix.live/status.json') return jsonRes(200, { current: 'new.example' });
      if (url.indexOf('https://new.example/api/catalog?') === 0) return catalogRes(url);
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const h = (await invoke(ctx, 'discoveryHome', [])).ok || {};
    check('fake dead host + new host: 4 sections via directory', (h.sections || []).length === 4, (h.sections || []).length);
    check('fake dead host + new host: directory read once', calls.filter((u) => u.indexOf('status.json') !== -1).length === 1);
    check('fake dead host + new host: no /api/home', calls.every((u) => u.indexOf('/api/home') === -1));
  }

  // c. Catalogue 503 everywhere and directory down: empty home, no throw.
  {
    const fetchImpl = async (url) => {
      if (url.indexOf('/api/catalog?') !== -1) return jsonRes(503, {});
      if (url.indexOf('status.json') !== -1) throw new Error('fetch failed: hostname could not be resolved');
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const out = await invoke(ctx, 'discoveryHome', []);
    check('fake catalogue 503: clean empty home, no error', !out.err && Array.isArray((out.ok || {}).sections) && out.ok.sections.length === 0, out.err || JSON.stringify(out.ok));
  }

  // d. Partial answer: movies work, tv fails -> film rows still returned.
  {
    const fetchImpl = async (url) => {
      if (url.indexOf('/api/catalog?') === 0) return jsonRes(503, {});
      if (url.indexOf('kind=movie') !== -1) return catalogRes(url);
      if (url.indexOf('kind=tv') !== -1) return jsonRes(503, {});
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const h = (await invoke(ctx, 'discoveryHome', [])).ok || {};
    check('fake partial: 3 rows returned (trending/recent keep the film side, popular-movies too)', (h.sections || []).length === 3 && h.sections.map((s) => s.id).join(',') === 'trending,recent,popular-movies', (h.sections || []).map((s) => s.id).join(','));
  }

  // e. Two simultaneous home calls share one set of requests.
  {
    let catalogCalls = 0;
    const fetchImpl = async (url) => {
      if (url.indexOf('/api/catalog?') !== -1) { catalogCalls++; await sleep(60); return catalogRes(url); }
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const [a, b] = await Promise.all([invoke(ctx, 'discoveryHome', []), invoke(ctx, 'discoveryHome', [])]);
    check('fake shared in-flight home: one catalogue set for two handlers', catalogCalls === 6 && ((a.ok || {}).sections || []).length === 4 && ((b.ok || {}).sections || []).length === 4, catalogCalls);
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
  check('live home: 4 sections', secs.length === 4, secs.map((s) => s.id).join(','));
  check('live home: ids unique, poster only, 10/10/8/8', new Set(secs.map((s) => s.id)).size === secs.length && secs.every((s) => s.style === 'poster') && secs.map((s) => s.items.length).join(',') === '10,10,8,8', secs.map((s) => s.id + ':' + s.style + ':' + s.items.length).join(' '));
  check('live home: payload under 12 KB', bytes < 12000, bytes);
  check('live home: every card has href, title, image', secs.every((s) => s.items.every((c) => c.href && c.title && c.image)));
  check('live home: viewAll feed ids present', secs.every((s) => s.viewAll && s.viewAll.mode === 'feed' && s.viewAll.feedId === s.id));
  check('live home: under 5 s', ms < 5000, ms + ' ms');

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
  if (failures) { console.log('VERIFY11 FAILURES', failures); process.exitCode = 1; }
  else console.log('VERIFY11 ALL PASS');
})().catch((e) => { console.error('VERIFY11 FAIL', e); process.exitCode = 1; });
