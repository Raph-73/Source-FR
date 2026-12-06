const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Referer': 'https://miaw.tv/' };
(async () => {
  const w = await fetch('https://miaw.tv/api/watch/series/47663?season=1&episode=1', { headers: { ...H, Accept: 'application/json' } });
  const j = await w.json();
  const mov = j.data.players.find(p => p.type === 'moviez');
  console.log('src', mov && mov.src);
  if (!mov) return;
  const r = await fetch(mov.src, { headers: { ...H, Accept: 'text/html' } });
  const html = await r.text();
  console.log('landed', r.url.slice(0, 120), r.status, html.length);
  const p2 = html.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
  console.log('P2', p2 ? p2[1].slice(0, 200) : 'NONE');
  const m3 = html.match(/https?:[^"'\\ ]+\.m3u8[^"'\\ ]*/g);
  console.log('inline m3u8', m3 ? m3.slice(0, 3) : 'none');
})();
