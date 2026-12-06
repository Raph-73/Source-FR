const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

async function get(url, headers) {
  const r = await fetch(url, { headers: headers || {}, redirect: 'follow' });
  const b = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get('content-type') || '', text: b.toString('utf8'), len: b.length };
}
function child(text, base) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    if (/^#EXT-X-STREAM-INF:/i.test(lines[i])) {
      for (let k = i + 1; k < lines.length; k++) if (lines[k] && lines[k][0] !== '#') return new URL(lines[k], base).href;
    }
    if (/^#EXTINF:/i.test(lines[i]) && lines[i + 1]) return new URL(lines[i + 1], base).href;
  }
  return '';
}

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  for (const ep of [1, 2, 3, 4]) {
    const s = await call(ctx, 'extractStreamUrl', [`tv-100757-s1e${ep}`, 'vf'], 120000);
    const h = s.headers || {};
    console.log(`\n===== EP${ep} (${s.provider}) headers: ${JSON.stringify(Object.keys(h))}`);
    console.log('  REQ:', s.url);
    const m = await get(s.url, h);
    console.log(`  master ${m.status} ${m.type} ${m.len}b`);
    console.log(m.text.slice(0, 900));
    const kid = child(m.text, s.url);
    if (!kid) { console.log('  NO CHILD'); continue; }
    console.log('  CHILD:', kid);
    const pl = await get(kid, h);
    console.log(`  playlist ${pl.status} ${pl.type} ${pl.len}b key=${/EXT-X-KEY/.test(pl.text)}`);
    const seg = child(pl.text, kid);
    console.log('  first seg:', seg);
    if (seg) {
      const sg = await get(seg, Object.assign({}, h, { Range: 'bytes=0-4095' }));
      const ts = sg.len >= 377 && sg.text.charCodeAt(0) === 0x47;
      console.log(`  segment ${sg.status} ${sg.type} ${sg.len}b ts=${ts}`);
    }
  }
})();
