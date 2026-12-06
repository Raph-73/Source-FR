const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json', Referer: 'https://miaw.tv/' };
(async () => {
  for (const page of [5, 8, 12, 17, 18, 19, 20]) {
    const r = await fetch(`https://miaw.tv/api/series/30984/seasons/1?page=${page}`, { headers: H });
    const j = await r.json();
    const eps = j.data && j.data.episodes || [];
    console.log('p' + page, r.status, 'count=' + eps.length, 'first=' + (eps[0] && eps[0].episode), 'last=' + (eps[eps.length - 1] && eps[eps.length - 1].episode));
  }
})();
