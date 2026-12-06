const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const P = 'https://falzey.lol/api/video_proxy.php?file=/movies/The-Odyssey-HD-2026.mp4&cdn=cdn80.zen-blk.store';
const profiles = {
  bare: { 'User-Agent': CHROME },
  referer: { 'User-Agent': CHROME, Referer: 'https://stream-flix.lol/' },
  browser: {
    'User-Agent': CHROME,
    Referer: 'https://stream-flix.lol/',
    Origin: 'https://stream-flix.lol',
    Accept: 'video/webm,video/ogg,video/*;q=0.9,*/*;q=0.5',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    Range: 'bytes=0-4095'
  },
  identity: {
    'User-Agent': CHROME,
    Referer: 'https://stream-flix.lol/',
    Accept: '*/*',
    'Accept-Encoding': 'identity',
    Range: 'bytes=0-4095'
  }
};

(async () => {
  for (const [name, headers] of Object.entries(profiles)) {
    try {
      const r = await fetch(P + '&probe=' + name, { headers, redirect: 'manual', signal: AbortSignal.timeout(20000) });
      const b = Buffer.from(await r.arrayBuffer());
      console.log(name, '->', r.status, b.length + 'b', 'ct', r.headers.get('content-type'), 'loc', r.headers.get('location'), 'len', r.headers.get('content-length'), 'cr', r.headers.get('content-range'), 'ar', r.headers.get('accept-ranges'));
      console.log('  head', b.length ? [...b.slice(0, 12)].map((x) => x.toString(16).padStart(2, '0')).join(' ') : '');
      if (b.length && r.headers.get('content-type')?.includes('html')) console.log('  body', b.toString('utf8', 0, 200).replace(/\s+/g, ' '));
    } catch (e) {
      console.log(name, 'ERR', e.message);
    }
  }
})();
