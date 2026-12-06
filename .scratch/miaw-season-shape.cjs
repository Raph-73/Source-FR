const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json', Referer: 'https://miaw.tv/' };
(async () => {
  for (const [season, page] of [[1, 0], [1, 1], [2, 1]]) {
    const r = await fetch(`https://miaw.tv/api/series/30984/seasons/${season}?page=${page}`, { headers: H });
    const j = await r.json();
    const eps = (j.data && j.data.episodes) || [];
    console.log('s' + season + 'p' + page, r.status, JSON.stringify(j.data && Object.keys(j.data)));
    console.log(eps.slice(0, 3).map(e => `${e.season}:${e.episode} ${e.name} avail=${e.available}`).join('\n'));
    console.log('...');
    console.log(eps.slice(-2).map(e => `${e.season}:${e.episode} ${e.name}`).join('\n'));
  }
  // a shorter, newer series for sanity
  const r2 = await fetch('https://miaw.tv/api/series/341936/seasons/1?page=1', { headers: H });
  const j2 = await r2.json();
  const e2 = (j2.data && j2.data.episodes) || [];
  console.log('koba s1p1', r2.status, e2.length, e2.slice(0, 4).map(e => `${e.season}:${e.episode} ${e.name}`).join(' | '));
})();
