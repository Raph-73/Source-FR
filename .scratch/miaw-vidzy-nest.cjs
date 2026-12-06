const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { candidates } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ctx = loadModule(path.resolve('Synthetiq-Module-Making-Kit/Miaw/index.js'), { verbose: false });
  const res = await call(ctx, 'extractStreamUrl', ['tv-47663-s1e1', 'dub'], 30000);
  const list = candidates(res);
  const target = list.find(c => /vidzy/.test(c.url));
  if (!target) return console.log('no vidzy');
  let url = target.url;
  for (let d = 0; d < 5; d++) {
    const r = await fetch(url, { headers: { ...target.headers, Range: 'bytes=0-262143' } });
    const text = await r.text();
    const head = text.slice(0, 200).replace(/\r?\n/g, ' | ');
    console.log(d, r.status, text.length, url.slice(0, 100));
    console.log('   ', head);
    const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    let child;
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^#EXT-X-STREAM-INF:|^#EXTINF:/.test(lines[i])) { child = lines.slice(i + 1).find(s => !s.startsWith('#')); if (child) break; }
    }
    if (!child || !/^\s*#EXTM3U/.test(text.slice(0, 20))) { console.log('   leaf'); break; }
    const next = /^https?:/i.test(child) ? child : (/^\//.test(child) ? new URL(child, url).href : new URL(child, url.replace(/[?#].*$/, '').replace(/\/[^\/]*$/, '/')).href);
    console.log('   child ->', next.slice(0, 110));
    url = next;
  }
})();
