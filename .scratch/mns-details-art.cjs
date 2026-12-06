const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Mugiwara', 'index.js'));
  for (const slug of ['frieren', 'les-carnets-de-lapothicaire', 'journal-with-witch']) {
    const d = await call(ctx, 'extractDetails', ['https://www.mugiwara-no-streaming.com/anime/' + slug], 30000);
    console.log('\n' + slug);
    for (const k of ['title', 'image', 'poster', 'backdrop', 'banner', 'description']) {
      if (d && d[k]) console.log(' ', k, String(d[k]).slice(0, 160));
    }
    const extra = Object.keys(d || {}).filter(k => !['title', 'image', 'poster', 'backdrop', 'banner', 'description'].includes(k));
    console.log('  other keys', extra.join(','));
  }
})();
