const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  Accept: '*/*',
  'Accept-Language': 'fr-FR,fr;q=0.9',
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
  const html = fs.readFileSync('season-blue-box-2.html', 'utf8');
  const urls = Array.from(new Set((html.match(/\/_next\/static\/chunks\/[^"]*\.js/g) || [])));
  fs.mkdirSync('mns-chunks', { recursive: true });
  let found = 0;
  for (const u of urls) {
    const name = u.split('/').pop();
    const dest = path.join('mns-chunks', name);
    if (!fs.existsSync(dest)) {
      const r = await get('https://www.mugiwara-no-streaming.com' + u);
      fs.writeFileSync(dest, r.text);
    }
    const t = fs.readFileSync(dest, 'utf8');
    const hits = ['episodeReleases', 'lecture', 'netflixOptions', 'crunchyrollOptions', 'video-url', 'episode-videos', 'sibnet', 'ansembed'].filter((k) => t.includes(k));
    if (hits.length) { found++; console.log(name, '->', hits.join(',')); }
  }
  console.log('chunks', urls.length, 'hits', found);
})();
