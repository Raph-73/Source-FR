#!/usr/bin/env node
// Scratch verification for MetaFlix 1.0.0-beta.12: HLS player headers use an
// AppleCoreMedia fingerprint without Referer (the segment CDN refuses every
// other client), and the MP4 reader retries a non-media redirect hop with the
// site Referer (falzey proxy) so the signed MP4 is found and offered too.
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
function jsonRes(status, data) {
  return { status, headers: { 'content-type': 'application/json' }, body: '', text: async () => '', json: async () => data };
}
function textRes(status, text, headers) {
  return { status, headers: Object.assign({ 'content-type': 'text/plain' }, headers || {}), body: '', text: async () => text, json: async () => null };
}
function redirectRes(loc) {
  return { status: 302, headers: { location: loc }, body: '', text: async () => '', json: async () => null };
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

async function fakeTests() {
  const SITE_MP4 = 'https://pro1.goliath.website/movies/Spider-Man.mp4';
  const SIGNED = SITE_MP4 + '?ff=1798303826.abc&fk=f23173cf';
  const FALZEY = 'https://falzey.lol/api/video_proxy.php?file=/movies/Spider-Man.mp4&cdn=pro1.goliath.website';

  // a. Heavy movie: proxy hop needs the site Referer; MP4 is found and HLS keeps Apple headers.
  {
    const calls = [];
    const fetchImpl = async (url, headers) => {
      calls.push({ url, headers: headers || {} });
      if (url === 'https://metaflix.app/api/title/movie/969681') {
        return jsonRes(200, { id: 969681, title: 'Spider-Man : Brand New Day', type: 'movie', overview: 'Resume', zen_heavy: true, runtime: 150, zen_quality: [] });
      }
      if (url === 'https://metaflix.app/api/stream/movie/969681') return jsonRes(200, { url: SITE_MP4 });
      if (url === 'https://metaflix.app/api/stream/movie/969681/direct') return jsonRes(200, { url: '/api/v/tok.m3u8' });
      if (url === 'https://metaflix.app/api/stream/movie/969681/moviez') return jsonRes(404, {});
      if (url === SITE_MP4) return redirectRes(FALZEY);
      if (url === FALZEY) {
        if (headers && headers.Referer === 'https://metaflix.app/') return redirectRes(SIGNED);
        return redirectRes('https://t.me/zenhsvr');
      }
      if (url === SIGNED) return { status: 206, headers: { 'content-type': 'video/mp4', 'content-range': 'bytes 0-1/10' }, body: '\0\0', text: async () => '\0\0', json: async () => null };
      if (url === 'https://metaflix.app/api/v/tok.m3u8') return textRes(200, '#EXTM3U\n#EXTINF:10,\nhttps://free.finepulfe.xyz/x/segment-000.ts\n#EXT-X-ENDLIST\n', { 'content-type': 'application/vnd.apple.mpegurl' });
      if (url === 'https://metaflix.app/api/v/tok/subtitles') return jsonRes(404, {});
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const out = await invoke(ctx, 'extractStreamUrl', ['movie-969681']);
    const st = out.ok || {};
    const servers = st.servers || [];
    const mp4 = servers.find((s) => s.streamType === 'mp4');
    const hls = servers.find((s) => s.streamType === 'hls');
    check('fake heavy movie: signed MP4 found through the proxy referer retry', !!(mp4 && mp4.url.indexOf('?ff=') !== -1 && mp4.url.indexOf('fk=') !== -1), mp4 && mp4.url.slice(0, 80));
    check('fake heavy movie: MP4 URL carries no Referer header', !!(mp4 && !(mp4.headers || {}).Referer && String((mp4.headers || {})['User-Agent']).indexOf('Mozilla/') === 0));
    check('fake heavy movie: HLS still the default (zen_heavy)', st.streamType === 'hls' && st.provider === 'direct', st.streamType + '/' + st.provider);
    check('fake heavy movie: HLS player headers use AppleCoreMedia with no Referer', !!(hls && String((hls.headers || {})['User-Agent']).indexOf('AppleCoreMedia/') === 0 && !(hls.headers || {}).Referer && !(hls.headers || {}).Origin), JSON.stringify(hls && hls.headers));
    check('fake heavy movie: response-level headers are the HLS Apple headers', String((st.headers || {})['User-Agent']).indexOf('AppleCoreMedia/') === 0 && !(st.headers || {}).Referer);
    check('fake heavy movie: master playlist fetched with AppleCoreMedia', (() => { const c = calls.find((x) => x.url === 'https://metaflix.app/api/v/tok.m3u8'); return !!(c && String(c.headers['User-Agent']).indexOf('AppleCoreMedia/') === 0 && !c.headers.Referer); })());
    const falzeyCalls = calls.filter((x) => x.url === FALZEY);
    check('fake heavy movie: proxy hop tried once without referer then once with site referer', falzeyCalls.length === 2 && !falzeyCalls[0].headers.Referer && falzeyCalls[1].headers.Referer === 'https://metaflix.app/', falzeyCalls.map((c) => c.headers.Referer || '-').join(','));
    check('fake heavy movie: t.me never requested', calls.every((x) => x.url.indexOf('t.me') === -1));
  }

  // b. Plain title (MP4 default, like Harry Potter): MP4 stays default, HLS headers still Apple.
  {
    const fetchImpl = async (url, headers) => {
      if (url === 'https://metaflix.app/api/title/tv/224377') return jsonRes(200, { id: 224377, title: 'Harry Potter', type: 'tv', overview: 'x', zen_heavy: false, zen_quality: [{ season: 1, label: '1080p', low: false }] });
      if (url === 'https://metaflix.app/api/stream/tv/224377?season=1&episode=1') return jsonRes(200, { url: 'https://r2.example/Harry.mp4?X-Amz=1' });
      if (url === 'https://metaflix.app/api/stream/tv/224377/direct?season=1&episode=1') return jsonRes(200, { url: null });
      if (url.indexOf('https://metaflix.app/api/skips/') === 0) return jsonRes(404, {});
      if (url === 'https://r2.example/Harry.mp4?X-Amz=1') return { status: 206, headers: { 'content-type': 'video/mp4' }, body: '\0\0', text: async () => '\0\0', json: async () => null };
      return jsonRes(404, {});
    };
    const ctx = loadFake(fetchImpl);
    const st = (await invoke(ctx, 'extractStreamUrl', ['tv-224377-s1e1'])).ok || {};
    check('fake plain title: MP4 stays default', st.streamType === 'mp4' && st.provider === 'zen' && st.url.indexOf('r2.example') !== -1, st.streamType + '/' + st.provider);
    check('fake plain title: no HLS server offered', (st.servers || []).length === 1 && st.servers[0].streamType === 'mp4');
  }
}

async function liveTests() {
  const ctx = loadModule(MODULE, { verbose: false });
  const host = (u) => { try { return new URL(u).host; } catch (_) { return ''; } };

  const sp = await call(ctx, 'extractStreamUrl', ['movie-969681'], 30000);
  const spMp4 = (sp.servers || []).find((s) => s.streamType === 'mp4');
  const spHls = (sp.servers || []).find((s) => s.streamType === 'hls');
  check('live Spider-Man: HLS default with AppleCoreMedia headers and no Referer', sp.streamType === 'hls' && String((sp.headers || {})['User-Agent']).indexOf('AppleCoreMedia/') === 0 && !(sp.headers || {}).Referer, String((sp.headers || {})['User-Agent']).slice(0, 30));
  check('live Spider-Man: signed MP4 also offered (proxy referer retry)', !!(spMp4 && /\?ff=/.test(spMp4.url) && host(spMp4.url) === 'pro1.goliath.website'), spMp4 && spMp4.url.slice(0, 70));
  if (spHls) {
    const r = await fetch(spHls.url, { headers: spHls.headers });
    const playlist = await r.text();
    const first = (playlist.split('\n').find((l) => l.startsWith('https://')) || '').trim();
    check('live Spider-Man: HLS playlist answers 200 with player headers', r.status === 200 && playlist.indexOf('#EXTM3U') === 0, r.status + ' ' + playlist.length + ' bytes');
    let segOk = false, segInfo = '';
    if (first) {
      const sr = await fetch(first, { headers: spHls.headers });
      const buf = await sr.arrayBuffer();
      segOk = sr.status === 200 && buf.byteLength > 100000;
      segInfo = sr.status + ' ' + sr.headers.get('content-type') + ' ' + buf.byteLength;
    }
    check('live Spider-Man: first HLS segment answers 200 video/mp2t with player headers', segOk, segInfo);
  }
  if (spMp4) {
    const mr = await fetch(spMp4.url, { headers: Object.assign({}, spMp4.headers, { Range: 'bytes=0-1' }) });
    const mb = await mr.arrayBuffer();
    check('live Spider-Man: signed MP4 answers 200/206 to a range with player headers', (mr.status === 200 || mr.status === 206) && mb.byteLength <= 16, mr.status + ' ' + mb.byteLength);
  }

  const hp = await call(ctx, 'extractStreamUrl', ['tv-224377-s1e1'], 30000);
  check('live Harry Potter: MP4 still default', hp.streamType === 'mp4' && hp.provider === 'zen' && !!(hp.url && /r2\.cloudflarestorage\.com/.test(host(hp.url))), (hp.streamType || '') + ' ' + host(hp.url));

  const bb = await call(ctx, 'extractStreamUrl', ['tv-1396-s1e1'], 30000);
  const bbHls = (bb.servers || []).find((s) => s.streamType === 'hls');
  check('live Breaking Bad: MP4 + HLS both present, HLS headers AppleCoreMedia', bb.streamType === 'mp4' && bbHls && String((bbHls.headers || {})['User-Agent']).indexOf('AppleCoreMedia/') === 0 && !(bbHls.headers || {}).Referer, bb.streamType + ' ' + (bbHls && bbHls.label));

  const s = await call(ctx, 'searchResults', ['matrix'], 15000);
  check('live search matrix unchanged', Array.isArray(s) && s.length > 0 && s[0].title === 'Matrix', (s || []).length);
  const e = await call(ctx, 'extractEpisodes', ['tv-1396'], 20000);
  check('live episodes unchanged (62, flags)', e.length === 62 && e.every((x) => x.subAvailable === false && x.dubAvailable === true), e.length);
  const h = await call(ctx, 'discoveryHome', [], 15000);
  check('live home unchanged (4 poster rows)', (h.sections || []).length === 4 && h.sections.every((x) => x.style === 'poster'), (h.sections || []).map((x) => x.id + ':' + x.items.length).join(' '));
}

(async () => {
  await fakeTests();
  await liveTests();
  if (failures) { console.log('VERIFY12 FAILURES', failures); process.exitCode = 1; }
  else console.log('VERIFY12 ALL PASS');
})().catch((e) => { console.error('VERIFY12 FAIL', e); process.exitCode = 1; });
