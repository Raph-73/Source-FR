const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Referer': 'https://miaw.tv/' };
const HJ = { ...H, 'Accept': 'application/json' };
async function follow(url, headers, max) {
  let cur = url;
  for (let i = 0; i < max; i++) {
    const r = await fetch(cur, { headers, redirect: 'manual' });
    const loc = r.headers.get('location');
    console.log(' hop', i, r.status, cur.slice(0, 100), '->', loc ? loc.slice(0, 100) : '(none)');
    if (r.status >= 300 && r.status < 400 && loc) { cur = new URL(loc, cur).href; continue; }
    return { status: r.status, url: cur, headers: r.headers };
  }
  return { status: 0, url: cur };
}
(async () => {
  const w = await fetch('https://miaw.tv/api/watch/series/47663?season=1&episode=1', { headers: HJ });
  const j = await w.json();
  for (const p of j.data.players) console.log(p.entryId, p.type, p.src);
  const blink = j.data.players.find(p => p.entryId === 'blink:vf');
  if (blink) {
    const end = await follow(blink.src, H, 5);
    console.log('end', end.status, end.url.slice(0, 120));
    if (/\.mp4/i.test(end.url)) {
      const pr = await fetch(end.url, { headers: { ...H, Range: 'bytes=0-1' }, redirect: 'manual' });
      console.log('probe', pr.status, pr.headers.get('content-type'), pr.headers.get('content-range'));
    }
  }
  const mov = j.data.players.find(p => p.type === 'moviez');
  if (mov) {
    const r = await fetch(mov.src, { headers: { ...H, Accept: 'text/html' } });
    const html = await r.text();
    console.log('moviez page', r.status, html.length);
    const m = html.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
    console.log('P2', m ? m[1].slice(0, 150) : 'NONE');
    if (m) {
      const t = JSON.parse(m[1]).t;
      const s = await fetch('https://api.moviez.ac/api/v2/stream', {
        method: 'POST', headers: { ...HJ, 'Content-Type': 'application/json', Referer: mov.src, Origin: 'https://api.moviez.ac' },
        body: JSON.stringify({ t })
      });
      const txt = await s.text();
      console.log('moviez stream', s.status, txt.slice(0, 250));
    }
  }
})();
