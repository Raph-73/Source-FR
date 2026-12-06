#!/usr/bin/env node
/* Sweeps several catalogue titles through the real module and reports failures. */
const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js');

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

(async () => {
  const ctx = loadModule(mod, { verbose: false });
  const feed = await call(ctx, 'discoveryFeed', ['movies_popular', 1], 30000);
  const items = (feed.items || []).slice(0, Number(process.argv[2] || 12));
  console.log('testing ' + items.length + ' popular movies\n');

  for (const item of items) {
    const href = item.href || item.id;
    const t0 = Date.now();
    let out;
    try {
      out = await call(ctx, 'extractStreamUrl', [href, 'dub'], 40000);
    } catch (e) {
      console.log('ERROR  ' + href + ' "' + item.title + '" -> ' + e.message);
      continue;
    }
    const ok = out && Array.isArray(out.streams) && out.streams.length > 0;
    console.log((ok ? 'OK     ' : 'FAIL   ') + href + ' "' + item.title + '" in ' + (Date.now() - t0) + 'ms' +
      (ok ? ' q=' + out.quality + ' n=' + (out.qualities || []).length + ' url=' + String(out.url).slice(0, 90) : ' -> ' + (out.error && out.error.message)));
    await sleep(400);
  }
})();
