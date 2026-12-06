const https = require('node:https');
const FF = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';

function raw(url, h) {
  return new Promise((res, rej) => {
    const u = new URL(url);
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search, headers: h }, (x) => {
      const c = [];
      x.on('data', (d) => c.push(d));
      x.on('end', () => res({ status: x.statusCode, buf: Buffer.concat(c) }));
    });
    r.on('error', rej);
    r.end();
  });
}

(async () => {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
  const page = await fetch('https://vidzy.org/serie/100757/1/1/vf', { headers: { 'User-Agent': UA } }).then(r => r.text());
  const embed = (page.match(/(?:src|data-src)="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html)"/i) || [])[1];
  const e = await fetch(embed, { headers: { 'User-Agent': UA, Referer: 'https://vidzy.org/' } }).then(r => r.text());
  const src = (e.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
  console.log('src', src);
  const h = { 'User-Agent': FF, Accept: '*/*', 'Accept-Encoding': 'identity', Referer: embed, Origin: 'https://vidzy.cc' };
  const base = src.split('?')[0];
  const qs = src.split('?')[1];

  const variants = {
    'as-is': src,
    'gk-abc': src + '&gk=abc',
    'sp-1': src.replace('sp=0', 'sp=1'),
    'sp-2': src.replace('sp=0', 'sp=2'),
    'sp-3': src.replace('sp=0', 'sp=3'),
    'i-1': src.replace('i=0.0', 'i=1.0'),
    'master-v1-a1': base.replace('master.m3u8', 'master-v1-a1.m3u8') + '?' + qs,
    'master_1080': base.replace('master.m3u8', 'master_1080.m3u8') + '?' + qs,
    'index-v1-a1': base.replace('master.m3u8', 'index-v1-a1.m3u8') + '?' + qs,
    'index-v2-a1': base.replace('master.m3u8', 'index-v2-a1.m3u8') + '?' + qs,
    'index-v3-a1': base.replace('master.m3u8', 'index-v3-a1.m3u8') + '?' + qs,
    'index-v4-a1': base.replace('master.m3u8', 'index-v4-a1.m3u8') + '?' + qs,
    'master-noqs': base
  };

  for (const [tag, url] of Object.entries(variants)) {
    try {
      const r = await raw(url, h);
      const t = r.buf.toString('utf8');
      const res = (t.match(/RESOLUTION=\d+x\d+/g) || []).join(',');
      const segs = (t.match(/#EXTINF/g) || []).length;
      const first = t.startsWith('#EXTM3U') ? '' : t.slice(0, 60).replace(/\s+/g, ' ');
      console.log(`${tag.padEnd(14)} ${r.status} ${r.buf.length}b res=[${res}] segs=${segs} ${first}`);
    } catch (err) { console.log(`${tag.padEnd(14)} THROW ${err.message}`); }
  }
})();
