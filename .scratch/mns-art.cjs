const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');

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
  const riff = buf.slice(0, 4).toString();
  if (riff === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') {
    const kind = buf.slice(12, 16).toString();
    if (kind === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff) };
    }
  }
  return null;
}

function dl(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); return resolve(dl(new URL(res.headers.location, url).toString())); }
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, buf: Buffer.concat(chunks), type: res.headers['content-type'] }));
    }).on('error', reject);
  });
}

const BASE = 'https://static.mugiwara-no-streaming.com';
function asset(slug, rel, w) {
  if (!rel) return null;
  let p = String(rel).replace(/^\/+/, '');
  if (!/\.(?:jpe?g|png|webp|avif)$/i.test(p)) p += '.webp';
  return BASE + '/w' + w + '/Animes/' + slug + '/' + p;
}

(async () => {
  const note = JSON.parse(fs.readFileSync(path.join(__dirname, 'mns-o-note.json'), 'utf8'));
  const items = note.animes.slice(0, 16);
  for (const it of items) {
    const url = asset(it.slug, it.wallpaper, 1920);
    try {
      const r = await dl(url);
      const d = dims(r.buf);
      console.log(it.slug.padEnd(38), String(r.buf.length).padStart(7), d ? `${d.w}x${d.h} ${(d.w / d.h).toFixed(2)}:1` : 'unknown', it.wallpaper);
    } catch (e) {
      console.log(it.slug.padEnd(38), 'ERR', String(e).slice(0, 60));
    }
  }
})();
