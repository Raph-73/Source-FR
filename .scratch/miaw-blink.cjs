const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

async function main() {
  const w = await fetch('https://miaw.tv/api/watch/movie/1368337', {
    headers: { 'User-Agent': UA, 'Referer': 'https://miaw.tv/film/lodyssee/regarder', 'Accept': 'application/json' }
  });
  const j = await w.json();
  const players = j.data.players;
  console.log(players.map(p => p.entryId + ' -> ' + p.src).join('\n'));

  for (const p of players) {
    if (p.entryId !== 'blink:vf') continue;
    const r = await fetch(p.src, { headers: { 'User-Agent': UA, 'Referer': 'https://miaw.tv/film/lodyssee/regarder', 'Accept': 'application/json,text/plain,*/*' }, redirect: 'manual' });
    console.log('blink status', r.status, r.headers.get('content-type'), r.headers.get('location'));
    const t = await r.text();
    console.log('blink body', t.slice(0, 600));
  }

  const uq = await fetch('https://miaw.tv/api/uqload/hd/0l1o9sbyu6je.m3u8', {
    headers: { 'User-Agent': UA, 'Referer': 'https://miaw.tv/film/lodyssee/regarder' }, redirect: 'manual'
  });
  console.log('uqload', uq.status, uq.headers.get('location'));
}
main().catch(e => { console.error(e); process.exit(1); });
