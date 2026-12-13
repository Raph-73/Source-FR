// Measure beta.7: home and Live must answer fast even when the site stalls,
// and playback of an id ref must not download the snapshot again.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { makeFetchv2, makeCookieJar } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');

const code = fs.readFileSync(path.join(__dirname, '../Synthetiq-Module-Making-Kit/SportingStream/index.js'), 'utf8');
const real = makeFetchv2(makeCookieJar());

function load(fetchv2) {
  const sandbox = { console: { log() {}, warn() {}, error() {} }, globalThis: {} };
  sandbox.globalThis.fetchv2 = fetchv2;
  const ctx = vm.createContext(sandbox);
  vm.runInContext('var fetchv2 = globalThis.fetchv2;', ctx);
  vm.runInContext(code, ctx, { filename: 'index.js', timeout: 5000 });
  return ctx;
}
async function call(ctx, name, args) {
  const out = await vm.runInContext(`(async () => JSON.stringify(await globalThis.${name}.apply(null, ${JSON.stringify(args || [])})))()`, ctx, { timeout: 30000 });
  return JSON.parse(out);
}
const ms = (t) => Math.round(t) + ' ms';

// A. real site, cold runtime: full rows.
(async () => {
  let ctx = load(real);
  let t = Date.now();
  const home = await call(ctx, 'discoveryHome');
  console.log('cold home, real site:', ms(Date.now() - t), home.sections.length, 'rows,', home.sections.reduce((n, s) => n + s.items.length, 0), 'cards');
  t = Date.now();
  const live = await call(ctx, 'liveHome');
  console.log('cold live, real site:', ms(Date.now() - t), live.items.length, 'items');

  // B. cold runtime, site stalls: the cap decides, not the site.
  const stall = (url, headers, method, body, options) => new Promise((_, rej) => {
    setTimeout(() => rej(new Error('timeout')), (options && options.timeoutMs) || 30000);
  });
  ctx = load(stall);
  t = Date.now();
  const blocked = await call(ctx, 'liveHome');
  console.log('cold live, site stalled:', ms(Date.now() - t), blocked.items.length, 'items');
  t = Date.now();
  const blockedHome = await call(ctx, 'discoveryHome');
  console.log('cold home, site stalled:', ms(Date.now() - t), blockedHome.sections.length, 'rows,', blockedHome.sections.reduce((n, s) => n + s.items.length, 0), 'cards');

  // B2. warm runtime, site stalls: snapshot in memory answers at once.
  const ctxB = load(real);
  await call(ctxB, 'liveHome');
  ctxB.globalThis.fetchv2 = stall;
  vm.runInContext('fetchv2 = globalThis.fetchv2;', ctxB);
  const ctxWarm = ctxB;
  t = Date.now();
  const warm = await call(ctxWarm, 'liveHome');
  console.log('warm live, site stalled:', ms(Date.now() - t), warm.items.length, 'items');

  // C. site rejects at once (429 / offline).
  ctx = load(async () => { throw new Error('offline'); });
  t = Date.now();
  const offline = await call(ctx, 'liveHome');
  console.log('cold live, site offline:', ms(Date.now() - t), offline.items.length, 'items');

  // D. playback of an id ref: no snapshot call, only beacon + token + stream.
  let seen = [];
  ctx = load(async (url, headers, method) => {
    seen.push((method || 'GET') + ' ' + String(url).replace('https://sportingstream.site', ''));
    if (url.indexOf('/stream-token/') !== -1) return { status: 200, json: async () => ({ t: 'tok' }) };
    if (url.indexOf('/stream/') !== -1) return { status: 200, json: async () => ({ urls: ['https://northlive.lol/api/tv_proxy.php?id=14'] }) };
    return { status: 200, json: async () => ({ ok: true }) };
  });
  t = Date.now();
  const stream = await call(ctx, 'extractStreamUrl', ['sportingstream:14']);
  console.log('play id ref:', ms(Date.now() - t), 'isLive', stream.isLive, 'calls', seen.length, JSON.stringify(seen));
})();
