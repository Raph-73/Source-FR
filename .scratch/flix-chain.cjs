const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const base = { 'User-Agent': UA, Referer: 'https://stream-flix.lol/', Accept: '*/*', 'Accept-Encoding': 'identity' };
const urls = [
  'https://cdn80.zen-blk.store/series/VF/Outer-Banks/S01/outer-banks-S01-E01.mp4',
  'https://cdn80.zen-blk.store/movies/Bury-the-Devil-2026.mp4'
];
(async () => {
  for (const u of urls) {
    try {
      const first = await fetch(u, { headers: base, redirect: 'manual', signal: AbortSignal.timeout(15000) });
      const proxy = first.headers.get('location');
      console.log('\ncdn', first.status, '->', proxy);
      const second = await fetch(proxy, { headers: base, redirect: 'manual', signal: AbortSignal.timeout(15000) });
      const signed = second.headers.get('location');
      console.log('proxy', second.status, '->', signed);
      const v = await fetch(signed, { headers: { ...base, Range: 'bytes=0-4095' }, redirect: 'manual', signal: AbortSignal.timeout(20000) });
      const b = Buffer.from(await v.arrayBuffer());
      console.log('video', v.status, b.length + 'b', 'ct', v.headers.get('content-type'), 'len', v.headers.get('content-length'), 'cr', v.headers.get('content-range'));
      console.log('head', [...b.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join(' '));
    } catch (e) {
      console.log(u, 'ERR', e.message);
    }
  }
})();
