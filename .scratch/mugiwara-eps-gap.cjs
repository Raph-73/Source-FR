const path = require('path');
const { loadModule, call } = require(path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const MODULE = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/Mugiwara/index.js');

const ctx = loadModule(MODULE);
const SITE = 'https://www.mugiwara-no-streaming.com/catalogue/';

let last = Date.now(), maxGap = 0;
const hb = setInterval(() => {
  const t = Date.now(), gap = t - last;
  if (gap > maxGap) maxGap = gap;
  last = t;
}, 5);

(async () => {
  const list = process.argv.slice(2);
  const slugs = list.length ? list : ['bleach', 'one-piece', 'les-carnets-de-lapothicaire'];
  for (const slug of slugs) {
    maxGap = 0; last = Date.now();
    const t0 = Date.now();
    let out = null, err = null;
    try { out = await call(ctx, 'extractEpisodes', [SITE + slug]); } catch (e) { err = e && e.message; }
    const ms = Date.now() - t0;
    const n = Array.isArray(out) ? out.length : -1;
    const bytes = out ? Buffer.byteLength(JSON.stringify(out), 'utf8') : 0;
    console.log(slug.padEnd(28), String(ms).padStart(6) + ' ms', 'eps ' + String(n).padStart(5),
      'payload ' + String(bytes).padStart(7) + ' B', 'maxgap ' + String(maxGap).padStart(4) + ' ms', err ? 'ERR ' + err : '');
  }
  clearInterval(hb);
})();
