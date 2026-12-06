const path = require('node:path');
const https = require('node:https');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

function dims(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 8) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      if (m === 0xd8 || m === 0x01) { i += 2; continue; }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  if (buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a') return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  return null;
}
function dl(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); return resolve(dl(new URL(res.headers.location, url).toString())); }
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, buf: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}
async function show(tag, url) {
  if (!url) return;
  try {
    const r = await dl(url);
    const d = dims(r.buf);
    console.log('   ', tag.padEnd(9), r.status, d ? `${d.w}x${d.h} ${(d.w / d.h).toFixed(2)}:1` : 'unknown', url.slice(0, 96));
  } catch (e) { console.log('   ', tag, 'ERR', String(e).slice(0, 60)); }
}
(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Franime', 'index.js'));
  const home = await call(ctx, 'discoveryHome', [], 30000);
  const hero = home.sections.find(s => s.style === 'hero');
  for (const it of hero.items) {
    console.log('\n' + it.title + ' (' + it.id + ')');
    await show('poster', it.image);
    await show('banner', it.backdrop);
  }
})();
