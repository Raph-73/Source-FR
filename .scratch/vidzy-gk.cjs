const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

async function get(url, headers) {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': UA }, headers || {}), redirect: 'follow' });
  const t = await r.text();
  return { status: r.status, type: r.headers.get('content-type') || '', text: t, url: r.url };
}

(async () => {
  const key = await get('https://heiwastream.fr/api/v1/vidzy-cle', {
    Accept: 'application/json',
    'X-Requested-With': 'heiwa-web',
    Referer: 'https://heiwastream.fr/'
  });
  console.log('vidzy-cle', key.status, key.text.slice(0, 300));
  let gk = '';
  try { gk = JSON.parse(key.text).gk || ''; } catch (_) {}
  console.log('gk len', gk.length);

  const master = 'https://u14.vidzy.org/hls2/06/00053/,ky8btnn1gi5h_n,.urlset/master.m3u8?t=15kxrk3wVtIsNjJcpXeq0_T9omAj07zzGxlaAtKbJ-o&s=1794397660&e=14400&f=267738&i=0.0&sp=0&fr=ky8btnn1gi5h';
  const variants = [
    ['plain', master, 'https://vidzy.cc/embed-ky8btnn1gi5h.html'],
    ['gk-append', master + (gk ? '&gk=' + encodeURIComponent(gk) : ''), 'https://vidzy.cc/embed-ky8btnn1gi5h.html'],
    ['gk-header', master, 'https://vidzy.cc/embed-ky8btnn1gi5h.html', gk ? { 'X-GK': gk, 'X-Vidzy-Key': gk } : {}],
  ];
  for (const [tag, url, ref, extra] of variants) {
    const r = await get(url, Object.assign({ Accept: 'application/vnd.apple.mpegurl,*/*', Referer: ref, Origin: 'https://vidzy.cc' }, extra || {}));
    console.log(`\n[${tag}] ${r.status} ${r.type} ${r.text.length}b`);
    console.log(r.text.slice(0, 260).replace(/\n/g, ' | '));
  }
})();
