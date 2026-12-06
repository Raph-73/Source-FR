const https = require('node:https');
const URL0 = process.argv[2];
if (!URL0) { console.log('usage: node mp4-res2.cjs <mp4 url>'); process.exit(1); }

function getBytes(url, start, end) {
  return new Promise((resolve) => {
    const req = https.request(new URL(url), { method: 'GET', headers: { Range: `bytes=${start}-${end}` } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, buf: Buffer.concat(chunks), cr: res.headers['content-range'] }));
    });
    req.on('error', (e) => resolve({ status: 0, buf: Buffer.alloc(0), err: e.message }));
    req.setTimeout(20000, () => req.destroy());
    req.end();
  });
}

function boxes(buf, off, end, out) {
  while (off + 8 <= end) {
    let size = buf.readUInt32BE(off);
    const type = buf.toString('latin1', off + 4, off + 8);
    let hdr = 8;
    if (size === 1) { size = Number(buf.readBigUInt64BE(off + 8)); hdr = 16; }
    if (size === 0) size = end - off;
    if (size < hdr || off + size > end) break;
    out.push({ type, start: off, body: off + hdr, end: off + size });
    if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(type)) boxes(buf, off + hdr, off + size, out);
    off += size;
  }
}

(async () => {
  const head = await getBytes(URL0, 0, 3 * 1024 * 1024);
  console.log('head', head.status, head.buf.length, head.cr);
  const out = [];
  boxes(head.buf, 0, head.buf.length, out);
  console.log('boxes', out.map((b) => b.type).join(','));
  for (const b of out) {
    if (b.type !== 'tkhd' || b.body + 84 > b.end) continue;
    const v = head.buf[b.body];
    const w = head.buf.readUInt32BE(b.end - 8) / 65536;
    const h = head.buf.readUInt32BE(b.end - 4) / 65536;
    console.log('tkhd version', v, '->', Math.round(w) + 'x' + Math.round(h));
  }
  process.exit(0);
})();
