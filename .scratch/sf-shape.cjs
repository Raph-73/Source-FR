const BASE = 'https://stream-flix.lol';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json', Referer: BASE + '/', 'Accept-Language': 'fr-FR,fr;q=0.9' };

async function j(path) {
  const url = BASE + path;
  const r = await fetch(url, { headers: H, redirect: 'follow', signal: AbortSignal.timeout(25000) });
  const t = await r.text();
  let d = null;
  try { d = JSON.parse(t); } catch (_) {}
  return { path, status: r.status, ct: r.headers.get('content-type'), len: t.length, sample: t.slice(0, 600), data: d };
}

function keys(obj) { return obj && typeof obj === 'object' ? Object.keys(obj) : []; }

(async () => {
  const home = await j('/api/home/catalog');
  console.log('HOME', home.status, home.len, keys(home.data));
  if (home.data) {
    for (const k of Object.keys(home.data)) {
      const v = home.data[k];
      console.log(' ', k, Array.isArray(v) ? 'array ' + v.length : typeof v, Array.isArray(v) && v[0] ? JSON.stringify(v[0]).slice(0, 900) : '');
    }
  }

  const search = await j('/api/home/search?q=odyssee&limit=24');
  console.log('\nSEARCH', search.status, search.len, keys(search.data));
  if (search.data) {
    const m = search.data.movies || [];
    const s = search.data.series || [];
    console.log(' movies', m.length, m[0] ? JSON.stringify(m[0]).slice(0, 900) : '');
    console.log(' series', s.length, s[0] ? JSON.stringify(s[0]).slice(0, 900) : '');
  }

  const by = await j('/api/catalog/by-tmdb/movie/1368337');
  console.log('\nBYTMDB MOVIE', by.status, by.len, JSON.stringify(by.data).slice(0, 1200));

  const browse = await j('/api/catalog/browse?type=movie&sort=recent&page=1&limit=24');
  console.log('\nBROWSE', browse.status, browse.len, keys(browse.data));
  if (browse.data) {
    console.log(' fields', keys(browse.data), 'items', (browse.data.items || []).length);
    console.log(' total', browse.data.total, 'page', browse.data.page, 'totalPages', browse.data.totalPages);
    console.log(' first', JSON.stringify((browse.data.items || [])[0]).slice(0, 900));
  }
})();
