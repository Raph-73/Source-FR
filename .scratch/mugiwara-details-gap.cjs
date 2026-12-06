const path = require('path');
const { loadModule, call } = require(path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const MODULE = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/Mugiwara/index.js');

const ctx = loadModule(MODULE);
const SITE = 'https://www.mugiwara-no-streaming.com/catalogue/';

let last = Date.now();
let maxGap = 0;
const hb = setInterval(() => {
  const t = Date.now();
  const gap = t - last;
  if (gap > maxGap) maxGap = gap;
  last = t;
}, 5);

(async () => {
  const slugs = process.argv.slice(2);
  const list = slugs.length ? slugs : ['one-piece', 'bleach', 'les-carnets-de-lapothicaire', 'the-ramparts-of-ice'];
  for (const slug of list) {
    maxGap = 0;
    last = Date.now();
    const t0 = Date.now();
    let out = null, err = null;
    try { out = await call(ctx, 'extractDetails', [SITE + slug]); } catch (e) { err = e && e.message; }
    const ms = Date.now() - t0;
    const bytes = out ? Buffer.byteLength(JSON.stringify(out), 'utf8') : 0;
    console.log(
      slug.padEnd(28),
      String(ms).padStart(6) + ' ms',
      'payload ' + String(bytes).padStart(6) + ' B',
      'maxgap ' + String(maxGap).padStart(4) + ' ms',
      out ? 'image=' + String(out.image || '').replace('https://static.mugiwara-no-streaming.com', '') : (err ? 'ERR ' + err : 'null')
    );
    if (out) console.log('   banner=' + String(out.banner || ''));
  }
  clearInterval(hb);
})();
