const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const urls = {
  odyssey: 'https://cdn80.zen-blk.store/movies/The-Odyssey-HD-2026.mp4?ff=1794414996._IggvWe0SdjHGsoXfcAmTS0b',
  outerBanks1: 'https://cdn80.zen-blk.store/series/VF/Outer-Banks/S01/outer-banks-S01-E01.mp4?ff=1794414996.lZQGULo4mdELUZ0F64ew6I0l',
  outerBanks3: 'https://cdn80.zen-blk.store/series/VF/Outer-Banks/S01/outer-banks-S01-E03.mp4?ff=1794414997._I-MUZg0wxkI8IaDk44zdJlZ',
  bury: 'https://cdn80.zen-blk.store/movies/Bury-the-Devil-2026.mp4?ff=1794415010.Iaw5_ExgVxzwk48psQxjhOy0',
  rookie1: 'https://cdn80.zen-blk.store/series/VF/The-Rookie/S01/the-rookie-S01-E01.mp4?ff=1794415027.onWWZc3JNVgR1VicpjH3mFGC',
  rookie8: 'https://cdn80.zen-blk.store/series/VF/The-Rookie/S08/The-Rookie-S08-E18.mp4?ff=1794415028.WcbqKCYdSOvJ8eneMFim8fOC',
  dune1: 'https://cdn80.zen-blk.store/series/VF/Dune-Prophecy/S01/Dune-Prophecy-S01-E01.mp4?ff=1794415011.79O-KWAMsoaaJ4WSqyBi0iHl'
};

async function get(url, headers) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
  return { r, buf: Buffer.from(await r.arrayBuffer()) };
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
  return { tracks: tracks.filter((t) => t.w > 0 && t.h > 0), codec };
}
(async () => {
  for (const [name, url] of Object.entries(urls)) {
    try {
      const { r, buf } = await get(url, { 'User-Agent': UA, Range: 'bytes=0-4194303' });
      console.log(name, r.status, r.headers.get('content-type'), JSON.stringify(parse(buf)));
    } catch (e) { console.log(name, 'ERR', e.message); }
  }
})();
