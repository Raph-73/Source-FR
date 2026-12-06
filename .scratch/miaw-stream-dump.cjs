const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: true });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  if (res && res.error) console.log('ERROR', res.error.message);
  console.log('streamType', res && res.streamType, 'quality', res && res.quality, 'lang', res && res.lang);
  console.log('qualities:');
  for (const q of (res && res.qualities) || []) console.log(' -', q.label, q.height || '', '->', q.url.slice(0, 110), JSON.stringify(q.headers || {}).slice(0, 160));
  console.log('servers:');
  for (const s of (res && res.servers) || []) console.log(' -', s.name, s.label, s.streamType, s.lang, s.url.slice(0, 90));
})();
