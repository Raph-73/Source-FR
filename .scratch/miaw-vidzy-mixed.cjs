const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { probe } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  const vid = (res.qualities || []).find(q => /vidzy/i.test(q.url));
  if (!vid) return console.log('no vidzy');
  const ff = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
  const sets = {
    'ff+maiwref+identity': { 'User-Agent': ff, Referer: 'https://miaw.tv/', Accept: '*/*', 'Accept-Encoding': 'identity' },
    'ff+vidzyref+identity': { ...vid.headers }
  };
  for (const [name, h] of Object.entries(sets)) {
    try { console.log(name, await probe(vid.url, h)); } catch (e) { console.log(name, 'FAIL', e.message); }
  }
})();
