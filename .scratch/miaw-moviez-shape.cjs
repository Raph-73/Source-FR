const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
(async () => {
  const pageUrl = 'https://api.moviez.ac/serie/30984/1/1?lang=vf&autoplay=1';
  const r = await fetch(pageUrl, { headers: { 'User-Agent': UA, 'Accept': 'text/html' } });
  const html = await r.text();
  console.log('page', r.status, html.length);
  const m = html.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
  console.log('P2', m ? m[1].slice(0, 200) : 'none');
  if (m) {
    const cfg = JSON.parse(m[1]);
    const s = await fetch('https://api.moviez.ac/api/v2/stream', {
      method: 'POST',
      headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'Referer': pageUrl, 'Origin': 'https://api.moviez.ac' },
      body: JSON.stringify({ t: cfg.t })
    });
    const txt = await s.text();
    console.log('stream', s.status, txt.slice(0, 400));
  }
})();
