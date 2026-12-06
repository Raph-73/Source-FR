const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Referer': 'https://miaw.tv/', Range: 'bytes=0-1' };
(async () => {
  const w = await fetch('https://miaw.tv/api/watch/series/47663?season=1&episode=1', { headers: { ...H, Accept: 'application/json' } });
  const j = await w.json();
  const blink = j.data.players.find(p => p.entryId === 'blink:vf');
  let cur = blink.src;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(cur, { headers: H, redirect: 'manual' });
    const buf = await r.arrayBuffer();
    const loc = r.headers.get('location');
    console.log(i, r.status, 'bytes=' + buf.byteLength, 'ct=' + r.headers.get('content-type'), 'loc=' + (loc ? loc.slice(0, 70) : 'none'), 'url=' + cur.slice(0, 80));
    if (r.status >= 300 && r.status < 400 && loc) { cur = new URL(loc, cur).href; continue; }
    console.log('FINAL', cur);
    break;
  }
})();
