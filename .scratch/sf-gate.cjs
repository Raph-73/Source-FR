const https = require('https');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const U = 'https://cdn80.zen-blk.store/movies/The-Odyssey-HD-2026.mp4';

function req(url, headers, method = 'GET') {
  return new Promise((resolve) => {
    const u = new URL(url);
    const r = https.request(u, { method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const b = Buffer.concat(chunks);
        resolve({ status: res.statusCode, loc: res.headers.location, ct: res.headers['content-type'], len: b.length, head: b.slice(0, 120).toString('utf8').replace(/\s+/g, ' ') });
      });
    });
    r.on('error', (e) => resolve({ err: e.message }));
    r.end();
  });
}

(async () => {
  const base = { 'User-Agent': UA, Referer: 'https://stream-flix.lol/', Accept: '*/*', 'Accept-Encoding': 'identity' };
  const cases = [
    ['plain', base],
    ['range', { ...base, Range: 'bytes=0-1' }],
    ['no-ref', { 'User-Agent': UA, Accept: '*/*', 'Accept-Encoding': 'identity', Range: 'bytes=0-1' }],
    ['chrome-ae', { 'User-Agent': UA, Referer: 'https://stream-flix.lol/', Accept: '*/*', 'Accept-Encoding': 'gzip, deflate, br' }],
    ['no-range-no-ref', { 'User-Agent': UA, Accept: '*/*', 'Accept-Encoding': 'identity' }]
  ];
  for (const [name, h] of cases) {
    const r = await req(U, h);
    console.log(name, JSON.stringify(r).slice(0, 400));
  }
})();
