const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Accept': 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', 'Referer': 'https://miaw.tv/' };
async function j(url) {
  const r = await fetch(url, { headers: H });
  const t = await r.text();
  console.log(url, r.status, t.length);
  return t;
}
(async () => {
  const a = await j('https://miaw.tv/api/series/30984/seasons/1?page=1');
  console.log(a.slice(0, 500));
  const b = await j('https://miaw.tv/api/watch/series/30984?season=1&episode=1');
  console.log(b.slice(0, 800));
  const c = await j('https://miaw.tv/api/watch/movie/1368337');
  console.log(c.slice(0, 800));
})();
