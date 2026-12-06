const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { candidates, probe } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  const mp4 = res.qualities.find(q => /\.mp4/.test(q.url));
  const ff = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
  const FF_HEADERS = { 'User-Agent': ff, Referer: 'https://miaw.tv/', Accept: '*/*', 'Accept-Encoding': 'identity' };
  try { console.log('mp4+firefox', await probe(mp4.url, FF_HEADERS)); } catch (e) { console.log('mp4+firefox FAIL', e.message); }
  const FF_VIDZY = { ...FF_HEADERS, Referer: 'https://vidzy.org/', Origin: 'https://vidzy.cc' };
  try { console.log('mp4+firefox+vidzyref', await probe(mp4.url, FF_VIDZY)); } catch (e) { console.log('mp4+ff+vidzyref FAIL', e.message); }
})();
