const https = require('node:https');
function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'Accept': 'application/vnd.api+json', 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      let b = ''; res.on('data', c => b += c); res.on('end', () => resolve({ status: res.statusCode, body: b }));
    }).on('error', reject);
  });
}
(async () => {
  const ids = [46231, 42765, 41370, 11469, 12, 47083, 7442, 46696];
  for (const id of ids) {
    const r = await get('https://kitsu.io/api/edge/anime/' + id + '?fields[anime]=canonicalTitle,posterImage,coverImage');
    if (r.status !== 200) { console.log(id, 'HTTP', r.status); continue; }
    const a = JSON.parse(r.body).data.attributes;
    const p = a.posterImage || {}, c = a.coverImage || {};
    const f = (o) => o ? `${o.width}x${o.height} ${(o.width/o.height).toFixed(2)}:1` : '-';
    console.log('\n' + id, a.canonicalTitle);
    console.log('  poster original', f(p.original), '\n         large     ', f(p.large), '\n         medium    ', f(p.medium));
    console.log('  cover  original', f(c.original), '\n         large     ', f(c.large));
  }
})();
