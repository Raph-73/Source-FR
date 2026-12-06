const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const P = 'https://falzey.lol/api/video_proxy.php?file=/movies/The-Odyssey-HD-2026.mp4&cdn=cdn80.zen-blk.store';

async function get(url, headers, redirect = 'manual') {
  const r = await fetch(url, { headers, redirect, signal: AbortSignal.timeout(15000) });
  const b = Buffer.from(await r.arrayBuffer());
  return { r, b };
}

(async () => {
  const base = { 'User-Agent': CHROME, Referer: 'https://stream-flix.lol/', Accept: '*/*', 'Accept-Encoding': 'identity' };
  const hop1 = await get(P, base);
  const signed = hop1.r.headers.get('location');
  console.log('signed', signed);
  const v = await get(signed, { ...base, Range: 'bytes=0-4095' });
  console.log('video', v.r.status, v.b.length + 'b', 'ct', v.r.headers.get('content-type'), 'loc', v.r.headers.get('location'), 'len', v.r.headers.get('content-length'), 'cr', v.r.headers.get('content-range'), 'ar', v.r.headers.get('accept-ranges'));
  console.log('head', [...v.b.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join(' '));
  if (v.r.headers.get('content-type')?.includes('html')) console.log(v.b.toString('utf8', 0, 300).replace(/\s+/g, ' '));
})();
