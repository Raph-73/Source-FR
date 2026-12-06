const path = require('path');
const { loadModule, call } = require(path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));

const MODULE = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/Mugiwara/index.js');
const ctx = loadModule(MODULE);

const cases = process.argv.slice(2);
const refs = cases.length ? cases : [
  'https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison1#ep-1',
  'https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison2#ep-1',
  'https://www.mugiwara-no-streaming.com/catalogue/blue-box/episodes/saison2#ep-1',
];

(async () => {
  for (const ref of refs) {
    for (const lang of ['sub', 'dub']) {
      const t0 = Date.now();
      try {
        const r = await call(ctx, 'extractStreamUrl', [ref, lang]);
        console.log(JSON.stringify({
          ref, lang, ms: Date.now() - t0,
          error: r && r.error ? r.error.message : null,
          quality: r && r.quality,
          intro: r && r.intro,
          outro: r && r.outro,
          langOut: r && r.lang,
        }));
      } catch (e) {
        console.log(JSON.stringify({ ref, lang, ms: Date.now() - t0, thrown: e && e.message }));
      }
    }
  }
})();
