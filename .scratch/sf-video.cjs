const BASE = 'https://stream-flix.lol';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json', Referer: BASE + '/', 'Accept-Language': 'fr-FR,fr;q=0.9' };

async function j(path) {
  const r = await fetch(BASE + path, { headers: H, signal: AbortSignal.timeout(30000) });
  const t = await r.text();
  let d = null;
  try { d = JSON.parse(t); } catch (_) {}
  return { status: r.status, data: d, sample: t.slice(0, 500) };
}

(async () => {
  for (const q of ["L'Odyssée", 'odyssee', 'odyssée', 'outer banks']) {
    const s = await j('/api/home/search?q=' + encodeURIComponent(q) + '&limit=12');
    const m = (s.data && s.data.movies) || [];
    const tv = (s.data && s.data.series) || [];
    console.log('SEARCH', JSON.stringify(q), s.status, 'movies', m.length, 'series', tv.length,
      m.slice(0, 3).map((x) => x.tmdb_id + ':' + x.title).join(' | '),
      tv.slice(0, 3).map((x) => x.tmdb_id + ':' + x.name).join(' | '));
  }

  const tm = await j('/api/tmdb/search/multi?query=' + encodeURIComponent('odyssee') + '&language=fr-FR&include_adult=false&page=1');
  console.log('\nTMDB', tm.status, 'results', (tm.data && tm.data.results || []).length);
  const od = (tm.data.results || []).find((x) => x.id === 1368337) || (tm.data.results || [])[0];
  console.log(' pick', od && JSON.stringify({ id: od.id, media_type: od.media_type, title: od.title || od.name }).slice(0, 300));

  const look = await j('/api/catalog/browse/lookup?movie=1368337&tv=');
  console.log('\nLOOKUP', look.status, JSON.stringify(look.data).slice(0, 500));

  const mvu = await j('/api/movies/3683/video-url');
  console.log('\nMOVIE VIDEO-URL', mvu.status, JSON.stringify(mvu.data).slice(0, 900));

  const ob = await j('/api/catalog/by-tmdb/tv/90228');
  console.log('\nOUTER BANKS BYTMDB', ob.status, JSON.stringify(ob.data).slice(0, 600));
  const dbId = ob.data && ob.data.id;
  if (dbId) {
    const eps = await j('/api/series/' + dbId + '/episode-videos');
    const list = Array.isArray(eps.data) ? eps.data : [];
    console.log(' EPISODES', eps.status, list.length, JSON.stringify(list[0]).slice(0, 500));
    console.log(' has_video false', list.filter((e) => e.has_video === false).length,
      'seasons', [...new Set(list.map((e) => e.season_number))].join(','));
    const e1 = await j('/api/series/' + dbId + '/season/1/episode/1/video-url');
    console.log(' EP1 VIDEO-URL', e1.status, JSON.stringify(e1.data).slice(0, 900));
  }
})();
