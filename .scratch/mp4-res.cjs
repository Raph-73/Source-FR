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
function parseTail(buf, absBase) {
  const out = [];
  for (let i = 0; i + 8 <= buf.length; i++) {
    if (buf.toString('ascii', i, i + 4) !== 'tkhd') continue;
    const start = i - 4;
    if (start < 0) continue;
    const size = buf.readUInt32BE(start);
    if (size < 80 || start + size > buf.length) continue;
    const w = buf.readUInt32BE(start + size - 8) / 65536;
    const h = buf.readUInt32BE(start + size - 4) / 65536;
    out.push({ w, h });
  }
  // codec fourcc
  let codec = '';
  const idx = buf.indexOf('avc1');
  const hevc = buf.indexOf('hvc1');
  const vapc = buf.indexOf('av01');
  if (idx >= 0) codec = 'avc1';
  else if (hevc >= 0) codec = 'hvc1';
  else if (vapc >= 0) codec = 'av01';
  return { tracks: out, codec };
}
async function measure(path) {
  const signed = await resolve(path);
  const head = await range(signed, 'bytes=0-1');
  const cr = head.res.headers.get('content-range') || '';
  const total = Number((cr.split('/')[1] || 0));
  if (!total) return { path, error: 'no size', status: head.res.status };
  const tailLen = Math.min(4000000, total);
  const tail = await range(signed, 'bytes=' + (total - tailLen) + '-' + (total - 1));
  return { path, total, ...parseTail(tail.buf, 0), tailStatus: tail.res.status };
}

(async () => {
  const list = [
    '/movies/The-Odyssey-HD-2026.mp4',
    '/movies/Bury-the-Devil-2026.mp4',
    '/series/VF/Outer-Banks/S01/outer-banks-S01-E01.mp4',
    '/series/VF/Outer-Banks/S01/outer-banks-S01-E02.mp4'
  ];
  for (const p of list) {
    try { console.log(JSON.stringify(await measure(p))); } catch (e) { console.log(p, 'ERR', e.message); }
  }
})();
