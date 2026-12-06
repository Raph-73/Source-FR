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
    'https://my.mail.ru/video/embed/8161718243690545283',
    'https://ansembed.net/embed-4psnm7md1jqa.html',
    'https://ansembed.net/embed-akak1fbli3l3.html',
    'https://ansembed.net/embed-e2q5voadpx9b.html'
  ]) {
    try {
      const r = await get(u);
      const t = r.text.match(/<title>([^<]*)<\/title>/i) || [];
      console.log(u, 'HTTP', r.status, 'title', t[1] || '(none)');
    } catch (e) {
      console.log(u, 'ERR', e.message);
    }
  }
})();
