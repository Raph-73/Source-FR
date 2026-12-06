const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { probe } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  const mp4 = (res.qualities || []).find(q => /\.mp4/.test(q.url));
  const vid = (res.qualities || []).find(q => /vidzy/i.test(q.url));
  const ff = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
  const base = { 'User-Agent': ff, Accept: '*/*', 'Accept-Encoding': 'identity' };
  const sets = {
    'mp4+vidzyorg-ref': { ...base, Referer: 'https://vidzy.org/' },
    'mp4+vidzycc-ref': { ...base, Referer: 'https://vidzy.cc/' },
    'mp4+no-ref': { ...base },
    'vidzy+vidzycc-ref': { ...base, Referer: 'https://vidzy.cc/' },
    'vidzy+no-ref': { ...base },
    'vidzy+embed-ref': { ...base, Referer: 'https://vidzy.cc/embed-d0e5rxnsvbh4.html' }
  };
  for (const [name, h] of Object.entries(sets)) {
    const target = name.startsWith('mp4') ? mp4 : vid;
    if (!target) { console.log(name, 'n/a'); continue; }
    try { console.log(name, await probe(target.url, h)); } catch (e) { console.log(name, 'FAIL', e.message); }
  }
})();
