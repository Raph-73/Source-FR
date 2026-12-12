#!/usr/bin/env node
/* Local check for the SportingStream sid fix. Real HTTP through the kit runtime. */
const path = require('node:path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
const { probe } = require('../Synthetiq-Module-Making-Kit/tools/media_probe.cjs');

const dir = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'SportingStream');

(async () => {
  const ctx = loadModule(path.join(dir, 'index.js'), { verbose: false });
  for (const id of ['sportingstream:2', 'sportingstream:20', 'sportingstream:1']) {
    const started = Date.now();
    const r = await call(ctx, 'extractStreamUrl', [id], 30000);
    const urls = (r.streams || []).filter((s) => typeof s === 'string' && /^https?:/.test(s));
    console.log(id, '->', urls.length, 'sources in', Date.now() - started, 'ms', 'isLive=' + r.isLive);
    urls.forEach((u, i) => console.log('  source', i + 1, new URL(u).host));
    for (let i = 0; i < urls.length; i++) {
      try {
        console.log('  probe', i + 1, await probe(urls[i], r.headers || {}));
      } catch (e) {
        console.log('  probe', i + 1, 'FAIL', e.message);
      }
    }
  }
})().catch((e) => { console.error('CHECK FAILED:', e.message); process.exit(1); });
