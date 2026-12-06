const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

function dims(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Franime', 'index.js'));
  const home = await call(ctx, 'discoveryHome', [], 30000);
  for (const s of home.sections) {
    if (s.style !== 'hero') continue;
    for (const it of s.items) {
      const r = await ctx.fetchv2 ? null : null;
      const res = await globalThis.fetch('https://api.franime.fr/api/anime-by-id/' + it.id);
      const a = await res.json();
      console.log('\n' + it.title + ' id=' + it.id);
      console.log(' keys:', Object.keys(a).join(', '));
      for (const k of Object.keys(a)) {
        if (/image|affiche|banner|poster|cover|backdrop|img/i.test(k)) console.log('  ', k, '=', String(a[k]).slice(0, 120));
      }
      const urls = [a.affiche, a.banner].filter(Boolean);
      for (const u of urls) {
        try {
          const ir = await fetch(u);
          const b = Buffer.from(await ir.arrayBuffer());
          const d = dims(b);
          console.log('   dims', d ? d.w + 'x' + d.h + ' (' + (d.w / d.h).toFixed(2) + ':1)' : '?', u.slice(0, 100));
        } catch (e) { console.log('   dims fetch failed', String(e)); }
      }
    }
    break;
  }
})().catch(e => { console.error('FAILED', e); process.exitCode = 1; });
