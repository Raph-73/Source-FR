const BASE = 'https://stream-flix.lol';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json', Referer: BASE + '/', 'Accept-Language': 'fr-FR,fr;q=0.9' };
async function j(path) {
  const r = await fetch(BASE + path, { headers: H, signal: AbortSignal.timeout(30000) });
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch (_) {}
  return { status: r.status, data: d, sample: t.slice(0, 200) };
}
(async () => {
  for (const q of ['?season=1', '?page=2', '?limit=200', '']) {
    const r = await j('/api/series/461/episode-videos' + q);
    const list = Array.isArray(r.data) ? r.data : [];
    console.log('episodes461', JSON.stringify(q), r.status, list.length,
      'seasons', [...new Set(list.map((e) => e.season_number))].sort((a,b)=>a-b).join(','));
  }
  const rookie = await j('/api/series/338/episode-videos');
  const rl = Array.isArray(rookie.data) ? rookie.data : [];
  console.log('rookie eps', rookie.status, rl.length, 'seasons', [...new Set(rl.map((e) => e.season_number))].sort((a,b)=>a-b).join(','));

  const s1 = await j('/api/tmdb/tv/100757/season/1?language=fr-FR');
  console.log('tmdb season1', s1.status, 'episodes', (s1.data && s1.data.episodes || []).length,
    'first', s1.data && s1.data.episodes && JSON.stringify({ n: s1.data.episodes[0].episode_number, name: s1.data.episodes[0].name, still: s1.data.episodes[0].still_path }).slice(0, 300));

  for (const sort of ['recent', 'rating', 'popular', 'recently-added']) {
    const r = await j('/api/catalog/browse?type=movie&sort=' + sort + '&page=1&limit=2');
    console.log('browse', sort, r.status, 'items', (r.data && r.data.items || []).length, 'total', r.data && r.data.total);
  }
  const search = await j('/api/home/search?q=outer&limit=5');
  console.log('search outer', search.status, 'movies', (search.data.movies||[]).length, 'series', (search.data.series||[]).length);
  console.log('series item', JSON.stringify((search.data.series||[])[0]).slice(0, 600));
})();
