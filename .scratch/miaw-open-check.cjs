const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const hrefs = [];
  const home = await call(ctx, 'discoveryHome', [], 60000);
  for (const s of (home && home.sections) || []) for (const it of s.items || []) hrefs.push(it.href);
  for (const feed of ['movies_rating', 'series_rating', 'movies_recent', 'series_recent']) {
    const page = await call(ctx, 'discoveryFeed', [feed, 1], 30000);
    for (const it of (page && page.items) || []) hrefs.push(it.href);
  }
  const uniq = [...new Set(hrefs)];
  console.log('catalogue hrefs collected:', uniq.length);

  const pick = [];
  for (let i = 0; i < uniq.length && pick.length < 40; i += Math.max(1, Math.floor(uniq.length / 40))) pick.push(uniq[i]);
  const bad = [];
  for (const href of pick) {
    try {
      const d = await call(ctx, 'extractDetails', [href], 30000);
      if (!d || !d.title) bad.push([href, 'no title']);
    } catch (e) {
      bad.push([href, e.message]);
    }
  }
  console.log(`opened ${pick.length - bad.length}/${pick.length}`);
  for (const [h, why] of bad) console.log('FAIL', h, '|', why);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
