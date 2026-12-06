const U = 'https://cdn80.zen-blk.store/movies/The-Odyssey-HD-2026.mp4';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
const EXO = 'ExoPlayerLib/2.19.1 (Linux; Android 13)';
const profiles = {
  bare: { 'User-Agent': CHROME },
  referer: { 'User-Agent': CHROME, Referer: 'https://stream-flix.lol/' },
  origin: { 'User-Agent': CHROME, Referer: 'https://stream-flix.lol/', Origin: 'https://stream-flix.lol' },
  browser: {
    'User-Agent': CHROME,
    Referer: 'https://stream-flix.lol/',
    Origin: 'https://stream-flix.lol',
    Accept: 'video/webm,video/ogg,video/*;q=0.9,application/ogg;q=0.7,audio/*;q=0.6,*/*;q=0.5',
    'Accept-Language': 'fr-FR,fr;q=0.9',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    'Sec-Fetch-Dest': 'video',
    'Sec-Fetch-Mode': 'no-cors',
    'Sec-Fetch-Site': 'cross-site'
  },
  firefox: {
    'User-Agent': FIREFOX,
    Referer: 'https://stream-flix.lol/',
    Accept: 'video/webm,video/ogg,video/*;q=0.9,*/*;q=0.5',
    'Accept-Encoding': 'identity'
  },
  exo: { 'User-Agent': EXO, Referer: 'https://stream-flix.lol/', Accept: '*/*', 'Accept-Encoding': 'identity' }
};

(async () => {
  for (const [name, headers] of Object.entries(profiles)) {
    try {
      const r = await fetch(U + '?x=' + name, { headers, redirect: 'manual', signal: AbortSignal.timeout(15000) });
      const b = Buffer.from(await r.arrayBuffer());
      console.log(name, '->', r.status, b.length + 'b', 'ct', r.headers.get('content-type'), 'loc', r.headers.get('location'), 'len', r.headers.get('content-length'));
      console.log('  head', b.length ? [...b.slice(0, 12)].map((x) => x.toString(16).padStart(2, '0')).join(' ') : '');
    } catch (e) {
      console.log(name, 'ERR', e.message);
    }
  }
})();
