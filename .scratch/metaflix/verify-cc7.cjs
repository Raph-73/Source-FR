#!/usr/bin/env node
// Scratch verification for MetaFlix 1.0.0-beta.7: DNS failure handling and recovery,
// then a live run against the Cloudflare edge IP that still serves metaflix.cc.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const https = require('https');
const dns = require('dns');
const { loadModule, call } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
const { probe } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'media_probe.cjs'));
const MODULE = path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js');
const source = fs.readFileSync(MODULE, 'utf8');
const NET_MSG = "MetaFlix : adresse du site introuvable (le domaine ne repond pas). Le site a peut-etre change d'adresse ; reessayez dans quelques minutes.";

function jsonRes(status, data) {
  return { status, headers: { 'content-type': 'application/json' }, body: '', text: async () => '', json: async () => data };
}
function htmlRes(status, text) {
  return { status, headers: { 'content-type': 'text/html' }, body: text, text: async () => text, json: async () => JSON.parse(text) };
}
function loadFake(fetchImpl) {
  const sandbox = { console, globalThis: {} };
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

async function simulated() {
  let state = { status: 429, dnsDead: true };
  const fetchImpl = async (url) => {
    if (url.indexOf('metaflix.live/status.json') !== -1) {
      return state.status === 200
        ? jsonRes(200, { current: 'new.example', status: { ok: true } })
        : htmlRes(429, '<html>rate limited</html>');
    }
    if (url.indexOf('metaflix.cc') !== -1 && state.dnsDead) {
      throw new Error('The operation could not be completed. A server with the specified hostname could not be found.');
    }
    if (url.indexOf('metaflix.cc') !== -1) {
      return jsonRes(429, { error: 'rate' });
    }
    if (url.indexOf('https://new.example/api/search') !== -1) {
      return jsonRes(200, { items: [{ id: 603, type: 'movie', title: 'The Matrix', poster_path: '/x.jpg', release_date: '1999-03-31', vote_average: 8.2 }] });
    }
    if (url.indexOf('https://new.example/api/title/movie/603') !== -1) {
      return jsonRes(200, { title: 'The Matrix', overview: 'Neo', runtime: 136, poster_path: '/x.jpg' });
    }
    return jsonRes(404, { error: 'unexpected ' + url });
  };

  // 1. Directory 429 + dead DNS host: explicit message, no 429 lock, empty home.
  let ctx = loadFake(fetchImpl);
  const s1 = await invoke(ctx, 'searchResults', ['matrix']);
  const st1 = await invoke(ctx, 'extractStreamUrl', ['movie-603', 'dub']);
  const h1 = await invoke(ctx, 'discoveryHome', []);
  console.log('[sim1] search err =', JSON.stringify(s1.err), s1.err === NET_MSG ? 'PASS' : 'FAIL');
  console.log('[sim1] stream err =', JSON.stringify(st1.ok && st1.ok.error && st1.ok.error.message), (st1.ok && st1.ok.error && st1.ok.error.message) === NET_MSG ? 'PASS' : 'FAIL');
  console.log('[sim1] home sections =', h1.ok && h1.ok.sections && h1.ok.sections.length);

  // 2. Recovery: directory now publishes new.example; next call must use it.
  state.status = 200;
  const s2 = await invoke(ctx, 'searchResults', ['matrix']);
  const d2 = await invoke(ctx, 'extractDetails', ['movie-603']);
  console.log('[sim2] search =', JSON.stringify(s2.ok && s2.ok[0] && { href: s2.ok[0].href, type: s2.ok[0].type, title: s2.ok[0].title }), s2.err || '');
  console.log('[sim2] details =', JSON.stringify(d2.ok && { title: d2.ok.title, url: d2.ok.url, type: d2.ok.type }), d2.err || '');

  // 3. Directory 429 + built-in host answering 429: the site limit message stays.
  state = { status: 429, dnsDead: false };
  ctx = loadFake(fetchImpl);
  const s3 = await invoke(ctx, 'searchResults', ['matrix']);
  console.log('[sim3] search err =', JSON.stringify(s3.err), /limite les requetes/.test(String(s3.err)) ? 'PASS' : 'FAIL');
}

async function live() {
  const realLookup = dns.lookup;
  const origRequest = https.request;
  https.request = function (u, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    if (opts && typeof opts === 'object') {
      opts = Object.assign({}, opts, {
        lookup: (host, o, done) => {
          if (host !== 'metaflix.cc') return realLookup(host, o, done);
          if (o && o.all) return done(null, [{ address: '172.67.141.30', family: 4 }]);
          return done(null, '172.67.141.30', 4);
        }
      });
    }
    return origRequest.call(https, u, opts, cb);
  };
  const ctx = loadModule(MODULE, { verbose: false });
  async function show(label, fn) {
    const t0 = Date.now();
    try { const r = await fn(); console.log('[live]', label, Date.now() - t0 + 'ms', r); return r; }
    catch (e) { console.log('[live]', label, Date.now() - t0 + 'ms FAIL', String(e && e.message || e).slice(0, 180)); return null; }
  }
  await show('home', async () => { const r = await call(ctx, 'discoveryHome', [], 15000); return (r.sections || []).length + ' sections'; });
  await show('search Matrix', async () => { const r = await call(ctx, 'searchResults', ['Matrix'], 15000); return r.length + ' cards, first=' + (r[0] && r[0].title + ' ' + r[0].type); });
  await show('details movie-603', async () => { const r = await call(ctx, 'extractDetails', ['movie-603'], 15000); return r.title + ' ' + r.year + ' ' + r.type; });
  const s = await call(ctx, 'extractStreamUrl', ['movie-603', 'dub'], 30000);
  console.log('[live] stream movie-603', 'default=' + s.defaultQuality, 'type=' + s.streamType, 'url=' + String(s.url || '').slice(0, 80), 'err=' + (s.error && s.error.message));
  if (s.url) {
    try { console.log('[live] probe', await probe(s.url, s.headers || {}, 'video')); }
    catch (e) { console.log('[live] probe FAIL', String(e && e.message || e).slice(0, 160)); }
  }
  const se = await call(ctx, 'extractStreamUrl', ['tv-37854-s1e1', 'dub'], 30000);
  console.log('[live] stream tv-37854-s1e1', 'default=' + se.defaultQuality, 'type=' + se.streamType, 'servers=' + (se.servers || []).map(x => x.name).join(','), 'url=' + String(se.url || '').slice(0, 80), 'err=' + (se.error && se.error.message));
}

(async () => {
  await simulated();
  await live();
})().catch(e => { console.error('VERIFY7 FAIL', e); process.exitCode = 1; });
