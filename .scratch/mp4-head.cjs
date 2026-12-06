const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const base = { 'User-Agent': UA, Referer: 'https://stream-flix.lol/', Accept: '*/*', 'Accept-Encoding': 'identity' };

async function resolve(path) {
  const first = await fetch('https://cdn80.zen-blk.store' + path, { headers: base, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  const proxy = first.headers.get('location');
  const second = await fetch(proxy, { headers: base, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  return second.headers.get('location');
}
async function range(url, r) {
  const res = await fetch(url, { headers: { ...base, Range: r }, redirect: 'manual', signal: AbortSignal.timeout(60000) });
  return { res, buf: Buffer.from(await res.arrayBuffer()) };
}
function parse(buf) {
  const tracks = [];
  for (let i = 4; i + 4 <= buf.length; i++) {
    if (buf.toString('ascii', i, i + 4) !== 'tkhd') continue;
    const start = i - 4;
    const size = buf.readUInt32BE(start);
    if (size < 84 || start + size > buf.length) continue;
    const w = buf.readUInt32BE(start + size - 8) / 65536;
    const h = buf.readUInt32BE(start + size - 4) / 65536;
    tracks.push({ w, h });
  }
  let codec = '';
  if (buf.indexOf('avc1') >= 0) codec = 'avc1';
  else if (buf.indexOf('hvc1') >= 0 || buf.indexOf('hev1') >= 0) codec = 'hevc';
  else if (buf.indexOf('av01') >= 0) codec = 'av1';
  const top = [];
  let off = 0;
  while (off + 8 <= Math.min(buf.length, 64) && top.length < 6) {
    const size = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    if (!size || size === 1) break;
    top.push({ type, at: off, size });
    off += size;
  }
  return { tracks, codec, top };
}

(async () => {
  const list = [
    '/movies/The-Odyssey-HD-2026.mp4',
    '/movies/Bury-the-Devil-2026.mp4',
    '/series/VF/Outer-Banks/S01/outer-banks-S01-E01.mp4'
  ];
  for (const p of list) {
    try {
      const signed = await resolve(p);
      const head = await range(signed, 'bytes=0-4194303');
      console.log(JSON.stringify({ p, ...parse(head.buf), status: head.res.status }));
    } catch (e) {
      console.log(p, 'ERR', e.message);
    }
  }
})();
