const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
const { probe } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'media_probe.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'));
  for (const [label, href] of [['L\'Odyssee', 'movie-1368337'], ['Clayface', 'movie-1400940'], ['Spider-Man BND', 'movie-969681']]) {
    const r = await call(ctx, 'extractStreamUrl', [href, 'dub'], 30000);
    console.log('\n===', label, '| default:', r.provider, '|', r.quality);
    const seen = new Set();
    for (const q of r.qualities || []) {
      if (seen.has(q.url)) continue;
      seen.add(q.url);
      const vidzy = /\.vidzy\.(cc|org|live)\//i.test(String(q.url));
      if (vidzy) { console.log('SKIP', q.label, '(CDN fingerprint gate; verified in Chrome separately)'); continue; }
      try {
        console.log('PASS', q.label, '|', await probe(q.url, q.headers || {}));
      } catch (e) {
        console.log('FAIL', q.label, '|', e.message);
      }
    }
  }
})().catch(e => { console.error('FAILED', e); process.exitCode = 1; });
