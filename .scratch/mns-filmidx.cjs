const https = require('node:https');
const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'fr-FR,fr;q=0.9',
  Referer: 'https://www.mugiwara-no-streaming.com/'
};
function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: H }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    }).on('error', reject);
  });
}
(async () => {
  for (const u of [
    'https://video.sibnet.ru/shell.php?videoid=4737409',
    'https://video.sibnet.ru/shell.php?videoid=4737412',
    'https://ansembed.net/embed-021ag4j03l0s.html',
    'https://ansembed.net/embed-61zrgqcrj8zz.html'
  ]) {
    const r = await get(u);
    const t = r.text.match(/<title>([^<]*)<\/title>/i) || [];
    const hls = r.text.match(/https?:\/\/[^"'\s]+\.m3u8[^"'\s]*/i) || [];
    console.log('\n', u, 'HTTP', r.status, 'len', r.text.length);
    console.log(' title', t[1] || '(none)');
    console.log(' hls', hls[0] || '(none)');
  }
})();
