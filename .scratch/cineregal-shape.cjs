const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'));
  for (const [label, href] of [['L\'Odyssee', 'movie-1368337'], ['Clayface', 'movie-1400940'], ['Spider-Man BND', 'movie-969681']]) {
    const started = Date.now();
    const r = await call(ctx, 'extractStreamUrl', [href, 'dub'], 30000);
    console.log('\n===', label, href, (Date.now() - started) + 'ms');
    console.log('provider:', r.provider, '| quality:', r.quality, '| lang:', r.lang, '| url:', String(r.url).slice(0, 110));
    console.log('streams:', JSON.stringify(r.streams));
    console.log('qualities:');
    for (const q of r.qualities || []) console.log('  -', q.label, '| height:', q.height, '|', String(q.url).slice(0, 90));
    console.log('servers:', (r.servers || []).map(s => s.label).join(', '));
    if (r.error) console.log('error:', r.error);
  }
})().catch(e => { console.error('FAILED', e); process.exitCode = 1; });
