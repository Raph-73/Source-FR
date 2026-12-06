const BASE = 'https://stream-flix.lol';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json', Referer: BASE + '/', 'Accept-Language': 'fr-FR,fr;q=0.9' };
async function j(path) {
  const r = await fetch(BASE + path, { headers: H, signal: AbortSignal.timeout(30000) });
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch (_) {}
  return { status: r.status, data: d, sample: t.slice(0, 300) };
}
(async () => {
  for (const sort of ['recent', 'rating']) {
    const r = await j('/api/catalog/browse?type=movie&sort=' + sort + '&page=1&limit=4');
    console.log(sort, (r.data.items || []).map((x) => x.title + ' ' + x.vote_average).join(' | '));
  }
  const det = await j('/api/movies/3683');
  console.log('movie detail', det.status, JSON.stringify(det.data).slice(0, 600));

  const home = await fetch(BASE + '/', { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(30000) });
  const html = await home.text();
  console.log('home', home.status, html.length);
  const links = [...html.matchAll(/(?:href|src|content)="([^"]*(?:icon|logo|apple-touch|og:image)[^"]*)"/gi)].map((m) => m[1]);
  console.log('icon links', [...new Set(links)].slice(0, 20).join('\n'));
})();
