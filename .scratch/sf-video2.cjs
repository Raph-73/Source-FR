const BASE = 'https://stream-flix.lol';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json', Referer: BASE + '/', 'Accept-Language': 'fr-FR,fr;q=0.9' };

async function j(path) {
  const r = await fetch(BASE + path, { headers: H, signal: AbortSignal.timeout(30000) });
  const t = await r.text();
  let d = null; try { d = JSON.parse(t); } catch (_) {}
  return { status: r.status, data: d, sample: t.slice(0, 400) };
}

(async () => {
  const ob = await j('/api/catalog/by-tmdb/tv/100757');
  console.log('OB bytmdb', ob.status, JSON.stringify(ob.data).slice(0, 500));
  const dbId = ob.data && ob.data.id;
  if (dbId) {
    const eps = await j('/api/series/' + dbId + '/episode-videos');
    const list = Array.isArray(eps.data) ? eps.data : [];
    console.log('eps', eps.status, list.length, 'seasons', [...new Set(list.map((e) => e.season_number))].sort((a, b) => a - b).join(','),
      'has_video false', list.filter((e) => e.has_video === false).length);
    console.log('first', JSON.stringify(list[0]).slice(0, 400));
    const last = list[list.length - 1];
    console.log('last', last && JSON.stringify({ s: last.season_number, e: last.episode_number, hv: last.has_video }));
    const vu = await j('/api/series/' + dbId + '/season/1/episode/1/video-url');
    console.log('ep1 url', vu.status, JSON.stringify(vu.data).slice(0, 500));
  }

  const look = await j('/api/catalog/browse/lookup?movie=1368337,87827&tv=100757');
  console.log('\nlookup mixed', look.status, 'keys', look.data && Object.keys(look.data));
  console.log(' movies', (look.data.movies || []).map((x) => x.tmdb_id + ':' + x.title).join(' | '));
  console.log(' series', (look.data.series || []).map((x) => x.tmdb_id + ':' + x.name).join(' | '));

  const look2 = await j('/api/catalog/browse/lookup?movie=&tv=100757');
  console.log('lookup tv-only', look2.status, JSON.stringify(look2.data).slice(0, 300));

  const tmdb = await j('/api/tmdb/tv/100757?language=fr-FR');
  console.log('\ntmdb tv', tmdb.status, tmdb.data && JSON.stringify({ name: tmdb.data.name, seasons: tmdb.data.number_of_seasons, seasonsArr: (tmdb.data.seasons || []).length }).slice(0, 300));

  const browseTv = await j('/api/catalog/browse?type=tv&sort=recent&page=1&limit=5');
  console.log('\nbrowse tv', browseTv.status, 'items', (browseTv.data.items || []).length, 'total', browseTv.data.total, 'first keys', Object.keys((browseTv.data.items || [])[0] || {}).join(','));
})();
