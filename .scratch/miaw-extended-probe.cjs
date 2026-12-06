const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['movie-1368337', 'dub'], 30000);
  for (const q of res.qualities || []) {
    if (/\.mp4(?:$|[?#])/i.test(q.url)) { console.log(q.label, 'mp4 skipped (range-only)'); continue; }
    const r = await fetch(q.url, { headers: q.headers });
    const text = await r.text();
    const ok = text.trim().startsWith('#EXTM3U');
    const segs = text.split(/\r?\n/).filter(l => l && !l.startsWith('#'));
    console.log(q.label, r.status, text.length, 'segs=' + segs.length, ok ? 'playlist' : 'NOT-PLAYLIST');
    if (!ok) { console.log('   ', text.slice(0, 120).replace(/\r?\n/g, ' | ')); continue; }
    const last = segs[segs.length - 1];
    const segUrl = new URL(last, q.url).href;
    const s = await fetch(segUrl, { headers: { ...q.headers, Range: 'bytes=0-187' } });
    const buf = Buffer.from(await s.arrayBuffer());
    const ts = buf.length >= 188 && buf[0] === 71 && buf[188 - 1] === 71;
    console.log('   first seg ok=' + (segs.length > 0), 'last seg', s.status, buf.length + 'B', ts ? 'mpeg-ts' : 'sig?');
  }
})();
