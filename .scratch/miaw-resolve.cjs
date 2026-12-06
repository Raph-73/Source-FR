const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Referer': 'https://miaw.tv/', 'Accept': '*/*' };

async function hops(url, max) {
  let cur = url;
  for (let i = 0; i < max; i++) {
    const r = await fetch(cur, { headers: H, redirect: 'manual' });
    console.log(i, 'GET', cur.slice(0, 110), '->', r.status, r.headers.get('location'));
    if (r.status >= 300 && r.status < 400) {
      cur = new URL(r.headers.get('location'), cur).href;
      continue;
    }
    const range = await fetch(cur, { headers: { ...H, 'Range': 'bytes=0-1023' }, redirect: 'manual' });
    console.log('  probe', range.status, range.headers.get('content-type'), range.headers.get('content-range'), range.headers.get('content-length'));
    return cur;
  }
  return cur;
}

async function main() {
  const r = await fetch('https://miaw.tv/api/watch/series/30984?season=1&episode=1', {
    headers: { ...H, 'Accept': 'application/json' }
  });
  const j = await r.json();
  console.log(j.data.players.map(p => p.entryId + ' | ' + p.src).join('\n'));
  const blink = j.data.players.find(p => p.entryId === 'blink:vf');
  if (blink) await hops(blink.src, 5);
}
main().catch(e => { console.error(e); process.exit(1); });
