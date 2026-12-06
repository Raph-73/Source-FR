const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

(async () => {
  const urls = [
    'https://cinesrc.st/embed/tv/100757?s=1&e=1',
    'https://cinesrc.st/embed/movie/1368337'
  ];
  for (const u of urls) {
    const r = await fetch(u, { headers: { 'User-Agent': UA } });
    const t = await r.text();
    console.log('\n===', u, r.status, t.length);
    const ms = [...new Set(t.match(/https?:[^"'\s<>\\]+\.m3u8[^"'\s<>\\]*/g) || [])];
    console.log('m3u8:', ms.slice(0, 10));
    const iframes = t.match(/<iframe[^>]+>/g) || [];
    console.log('iframes:', iframes.slice(0, 5).join('\n'));
    const urls2 = [...new Set(t.match(/https?:[^"'\s<>\\]+/g) || [])].filter((x) => /stream|embed|player|source|api|cdn/i.test(x));
    console.log('candidates:', urls2.slice(0, 25).join('\n'));
    console.log('res:', ((t.match(/(?:1080|720|480|360)p/g) || [])).slice(0, 20).join(','));
  }
})();
