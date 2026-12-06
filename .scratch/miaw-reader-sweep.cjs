const path = require('node:path');
const root = path.join(__dirname, '..');
const { loadModule, call } = require(path.join(root, 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const ctx = loadModule(path.join(root, 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const home = await call(ctx, 'discoveryHome', [], 60000);
  const sections = (home && home.sections) || [];
  const items = [];
  for (const s of sections) for (const it of s.items || []) if (items.length < 60) items.push(it);
  const picks = [];
  for (let i = 0; i < items.length && picks.length < 12; i++) {
    if (i % 5 === 0) picks.push(items[i]);
  }
  let ok = 0, blink = 0, fallback = 0;
  for (const card of picks) {
    let ep;
    try {
      const eps = await call(ctx, 'extractEpisodes', [card.href], 120000);
      ep = eps[0];
    } catch (e) { console.log('OPEN-FAIL', card.title, e.message); continue; }
    if (!ep) { console.log('NO-EP', card.title); continue; }
    for (const lang of ['dub', 'sub']) {
      const t = Date.now();
      const out = await call(ctx, 'extractStreamUrl', [ep.href, lang], 40000);
      const ms = Date.now() - t;
      if (!out || !out.url) { console.log('FAIL', card.title, lang, out && out.error && out.error.message); continue; }
      const names = (out.servers || []).map((s) => s.name);
      const hasBlink = names.includes('lecteur miaw');
      if (hasBlink && out.provider === 'blink') { ok++; blink++; }
      else { fallback++; console.log(`FALLBACK ${card.title} ${lang} -> ${out.provider} ${out.quality} ${ms}ms servers=${names.join('|')}`); }
      if (lang === 'sub' && names.includes('lecteur miaw 2') && (out.servers || []).some((s) => s.provider === 'miaw2' && s.lang === 'sub')) {
        console.log(`VOSTFR-MIAW2 ${card.title} ${out.provider} ${ms}ms default=${out.quality}`);
      }
      await sleep(250);
    }
  }
  console.log(`blink default ${blink}/${blink + fallback} (checked ${picks.length})`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
