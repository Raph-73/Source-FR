const path = require('path');
const { loadModule, call } = require(path.resolve(__dirname, 'local_runtime_probe.cjs'));
const MODULE = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/Mugiwara/index.js');

function makeCtx() {
  const log = [];
  const ctx = loadModule(MODULE, {
    verbose: false,
    wrapFetch: (base) => async function (url) {
      const t = Date.now();
      try {
        const r = await base.apply(null, arguments);
        log.push({ url, status: r.status, ms: Date.now() - t });
        return r;
      } catch (e) {
        log.push({ url, error: e.message, ms: Date.now() - t });
        throw e;
      }
    },
  });
  return { ctx, log };
}

function short(u) {
  try {
    const x = new URL(u);
    return x.hostname + x.pathname + (x.search ? '?' + x.search.slice(0, 40) : '');
  } catch (_) { return String(u).slice(0, 60); }
}

async function run(label, steps) {
  const { ctx, log } = makeCtx();
  const t0 = Date.now();
  let out;
  for (const step of steps) out = await call(ctx, step.fn, step.args);
  const ms = Date.now() - t0;
  const hosts = {};
  for (const r of log) {
    const h = short(r.url).split('/')[0];
    hosts[h] = (hosts[h] || 0) + 1;
  }
  console.log('\n== ' + label + ' : ' + ms + ' ms, ' + log.length + ' requetes');
  console.log('   hosts: ' + JSON.stringify(hosts));
  for (const r of log) console.log('   ' + String(r.ms).padStart(5) + ' ms ' + (r.status || r.error) + ' ' + short(r.url));
  console.log('   intro=' + JSON.stringify(out && out.intro) + ' outro=' + JSON.stringify(out && out.outro) + ' quality=' + (out && out.quality));
}

(async () => {
  const ref1 = 'https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison1#ep-1';
  const ref2 = 'https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison2#ep-1';
  const title = 'https://www.mugiwara-no-streaming.com/catalogue/one-piece';

  await run('S1 play, fiche jamais ouverte', [{ fn: 'extractStreamUrl', args: [ref1, 'sub'] }]);
  await run('fiche puis S1 play', [
    { fn: 'extractDetails', args: [title] },
    { fn: 'extractStreamUrl', args: [ref1, 'sub'] }
  ]);
  await run('episodes puis S2 play', [
    { fn: 'extractEpisodes', args: [title] },
    { fn: 'extractStreamUrl', args: [ref2, 'sub'] }
  ]);
})();
