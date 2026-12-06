const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

(async () => {
  const urls = [
    'https://heiwastream.fr/embed/movie/1368337?lang=vf&autoplay=1',
    'https://heiwastream.fr/embed/tv/100757/s01e01?lang=vf&autoplay=1'
  ];
  for (const u of urls) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000), redirect: 'follow' });
      const t = await r.text();
      console.log('\n', u, '->', r.status, t.length, 'final', r.url);
      const m = [...new Set(t.match(/https?:[^"'\s<>\\]+\.m3u8[^"'\s<>\\]*/g) || [])];
      console.log('m3u8', m.slice(0, 5));
      console.log('iframe', (t.match(/<iframe[^>]+>/g) || []).slice(0, 3).join(' '));
      console.log(t.slice(0, 400).replace(/\n/g, ' '));
    } catch (e) {
      console.log(u, 'ERR', e.message);
    }
  }
})();
