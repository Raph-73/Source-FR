#!/usr/bin/env node
// Scratch verification for MetaFlix 1.0.0-beta.8: live run on metaflix.app,
// plus a simulated old proxy hop that still needs the site Referer.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadModule, call } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
const MODULE = path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js');
const source = fs.readFileSync(MODULE, 'utf8');

function jsonRes(status, data) {
  return { status, headers: { 'content-type': 'application/json' }, body: '', text: async () => '', json: async () => data };
}
function rawRes(status, headers, body) {
  return { status, headers, body: body || '', text: async () => body || '', json: async () => JSON.parse(body || 'null') };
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
  // Directory publishes metaflix.app. The API answers a site-host proxy hop
  // that needs the Referer to redirect; the CDN hop refuses any Referer.
  const seen = [];
  const fetchImpl = async (url, headers) => {
    seen.push({ url, headers: headers || {} });
    if (url.indexOf('metaflix.live/status.json') !== -1) return jsonRes(200, { current: 'metaflix.app' });
    if (url === 'https://metaflix.app/api/title/movie/1') return jsonRes(200, { title: 'Test', overview: 'x' });
    if (url === 'https://metaflix.app/api/stream/movie/1') return jsonRes(200, { url: '/api/p?t=1' });
    if (url === 'https://metaflix.app/api/stream/movie/1/direct') return jsonRes(404, {});
    if (url === 'https://metaflix.app/api/skips/movie/1') return jsonRes(404, {});
    if (url === 'https://metaflix.app/api/p?t=1') {
      if (!(headers && headers.Referer)) return rawRes(403, { 'content-type': 'text/html' }, '<html>blocked</html>');
      return rawRes(302, { location: 'https://cdn.example/file.mp4?ff=1' }, '');
    }
    if (url === 'https://cdn.example/file.mp4?ff=1') {
      if (headers && headers.Referer) return rawRes(403, { 'content-type': 'text/html' }, '<html>blocked</html>');
      return rawRes(206, { 'content-type': 'video/mp4' }, '\0\0');
    }
    return jsonRes(404, { error: 'unexpected ' + url });
  };
  const ctx = loadFake(fetchImpl);
  const st = await invoke(ctx, 'extractStreamUrl', ['movie-1']);
  const ok = st.ok || {};
  console.log('[sim] type', ok.streamType, 'provider', ok.provider, 'url', ok.url);
  console.log('[sim] headers', JSON.stringify(ok.headers));
  console.log('[sim] PASS', ok.streamType === 'mp4' && ok.url === 'https://cdn.example/file.mp4?ff=1' && !ok.headers.Referer ? 'YES' : 'NO');
}

async function live() {
  const ctx = loadModule(MODULE, { verbose: false });
  const s = await call(ctx, 'searchResults', ['matrix'], 15000);
  console.log('[live] search', s.length, s[0] && s[0].title);
  const h = await call(ctx, 'discoveryHome', [], 15000);
  console.log('[live] home', (h.sections || []).length, 'sections');
  const d = await call(ctx, 'extractDetails', ['movie-603'], 15000);
  console.log('[live] details', d.title, d.year, d.url);
  const e = await call(ctx, 'extractEpisodes', ['tv-1396'], 20000);
  console.log('[live] episodes', e.length);
  const st = await call(ctx, 'extractStreamUrl', ['movie-603'], 30000);
  console.log('[live] stream movie-603', st.streamType, st.quality, st.provider, 'err=' + (st.error && st.error.message));
  console.log('[live] mp4 host', /pro1\.goliath\.website/.test(st.url || ''), 'referer?', !!(st.headers && st.headers.Referer));
  const st2 = await call(ctx, 'extractStreamUrl', ['tv-1396-s1e1'], 30000);
  console.log('[live] stream tv-1396-s1e1', st2.streamType, st2.quality, st2.provider, 'servers=' + (st2.servers || []).map((x) => x.name).join(','), 'subs=' + (st2.subtitles || []).length, 'err=' + (st2.error && st2.error.message));
  // Verify the signed MP4 with the exact headers the player receives.
  if (st.url) {
    const headers = Object.assign({}, st.headers, { Range: 'bytes=0-1' });
    const res = await fetchv2Check(st.url, headers);
    console.log('[live] mp4 range check', res.status, res.range || '', res.length);
  }
}

async function fetchv2Check(url, headers) {
  const https = require('https');
  return new Promise((resolve, reject) => {
    const req = https.request(url, { headers }, (res) => {
      let bytes = 0;
      res.on('data', (c) => { bytes += c.length; if (bytes > 64) res.destroy(); });
      res.on('end', () => resolve({ status: res.statusCode, range: res.headers['content-range'], length: res.headers['content-length'] }));
      res.on('close', () => resolve({ status: res.statusCode, range: res.headers['content-range'], length: res.headers['content-length'] }));
      res.on('error', () => resolve({ status: res.statusCode, range: res.headers['content-range'], length: res.headers['content-length'] }));
    });
    req.setTimeout(10000, () => { req.destroy(); resolve({ status: 0, error: 'timeout' }); });
    req.on('error', (e) => resolve({ status: 0, error: String(e.message || e) }));
    req.end();
  });
}

(async () => {
  await simulated();
  await live();
})().catch((e) => { console.error('VERIFY8 FAIL', e); process.exitCode = 1; });
