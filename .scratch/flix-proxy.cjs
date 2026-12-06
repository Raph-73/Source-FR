const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const urls = [
  'https://stream-flix.lol/api/movies/3683/video-proxy',
  'https://stream-flix.lol/api/movies/14758/video-proxy',
  'https://stream-flix.lol/api/series/461/season/1/episode/1/video-proxy'
];
(async () => {
  for (const u of urls) {
    for (const range of ['', 'bytes=0-4095']) {
      const headers = { 'User-Agent': UA, Referer: 'https://stream-flix.lol/lecture/movie/1368337', Accept: '*/*', 'Accept-Encoding': 'identity' };
      if (range) headers.Range = range;
      try {
        const r = await fetch(u + (range ? '?p=1' : ''), { headers, redirect: 'manual', signal: AbortSignal.timeout(20000) });
        const b = Buffer.from(await r.arrayBuffer());
        console.log('\n', u, range || 'full', '->', r.status, b.length + 'b', 'ct', r.headers.get('content-type'), 'loc', r.headers.get('location'), 'len', r.headers.get('content-length'), 'cr', r.headers.get('content-range'), 'ar', r.headers.get('accept-ranges'));
        console.log('  head', b.length ? [...b.slice(0, 12)].map((x) => x.toString(16).padStart(2, '0')).join(' ') : '');
        if (b.length && (r.headers.get('content-type') || '').includes('json')) console.log('  body', b.toString('utf8', 0, 300));
      } catch (e) {
        console.log(u, range || 'full', 'ERR', e.message);
      }
    }
  }
})();
