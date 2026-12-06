const https = require('https');

function dims(buf) {
  if (buf.slice(0, 4).toString('ascii') !== 'RIFF' || buf.slice(8, 12).toString('ascii') !== 'WEBP') return null;
  const kind = buf.slice(12, 16).toString('ascii');
  if (kind === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3), kind };
  if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff, kind };
  if (kind === 'VP8L') {
    const b = buf.readUInt32LE(21);
    return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1, kind };
  }
  return null;
}

function dl(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, buf: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

(async () => {
  for (const url of process.argv.slice(2)) {
    try {
      const r = await dl(url);
      const d = dims(r.buf);
      console.log(r.status, d ? (d.w + 'x' + d.h + ' ' + (d.w / d.h).toFixed(2) + ':1 ' + d.kind) : 'unknown', url);
    } catch (e) {
      console.log('ERR', String(e.message), url);
    }
  }
})();
