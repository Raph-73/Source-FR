const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
async function get(url, headers) {
  const r = await fetch(url, { headers, redirect: 'follow' });
  return { status: r.status, url: r.url, text: await r.text(), headers: r.headers };
}
(async () => {
  for (const ep of [1, 2, 3]) {
    const pageUrl = `https://api.moviez.ac/serie/100757/1/${ep}?lang=vf`;
    const p = await get(pageUrl, { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'fr-FR,fr;q=0.9', 'Referer': 'https://cineregal.onl/' });
    console.log(`\nEP${ep} page ${p.status} ${p.text.length}B final=${p.url}`);
    const m = p.text.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
    console.log('  P2:', m ? m[1].slice(0, 220) : 'NOT FOUND');
    if (/cloudflare|just a moment|challenge/i.test(p.text.slice(0, 2000))) console.log('  (challenge page?)');
    if (!m) { console.log('  title:', (p.text.match(/<title>([^<]*)/) || [])[1]); continue; }
    let cfg; try { cfg = JSON.parse(m[1]); } catch (e) { console.log('  P2 parse error'); continue; }
    console.log('  cfg keys:', Object.keys(cfg).join(','), '| lang:', cfg.lang, '| t len:', String(cfg.t || '').length);
    const r = await fetch('https://api.moviez.ac/api/v2/stream', {
      method: 'POST',
      headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Content-Type': 'application/json', 'Referer': pageUrl, 'Origin': 'https://api.moviez.ac' },
      body: JSON.stringify({ t: cfg.t })
    });
    const body = await r.text();
    console.log('  stream', r.status, body.slice(0, 260).replace(/\n/g, ' '));
  }
})();
