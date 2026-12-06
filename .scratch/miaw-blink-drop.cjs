const path = require('node:path');
const root = path.join(__dirname, '..');
const { loadModule, call } = require(path.join(root, 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(root, 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const log = [];
  const orig = ctx.fetchv2;
  ctx.fetchv2 = (url, headers, method, body, options) => {
    const t = Date.now();
    return orig(url, headers, method, body, options).then((r) => {
      log.push(`${Date.now() - t}ms ${r && r.status} ${String(url).slice(0, 95)}`);
      return r;
    }, (e) => { log.push(`${Date.now() - t}ms ERR ${String(url).slice(0, 95)} ${e.message}`); throw e; });
  };
  for (const href of ['movie-389-douze-hommes-en-colere', 'tv-4613-s1e1', 'tv-4613-s1e2']) {
    for (const lang of ['dub', 'sub']) {
      log.length = 0;
      const t = Date.now();
      const out = await call(ctx, 'extractStreamUrl', [href, lang], 40000);
      console.log(`\n== ${href} ${lang} ${Date.now() - t}ms -> ${out && out.provider} ${out && out.quality} servers=${out && out.servers && out.servers.map((s) => s.name).join('|')}`);
      for (const l of log) console.log('  ', l);
    }
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
