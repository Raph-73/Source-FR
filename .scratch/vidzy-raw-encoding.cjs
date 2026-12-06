const http = require('node:http');
const zlib = require('node:zlib');
const FF = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
const UAC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function raw(url, h) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request({ hostname: u.hostname, path: u.pathname + u.search, method: 'GET', headers: h }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

function decode(r) {
  const enc = String(r.headers['content-encoding'] || '');
  let b = r.buf;
  try {
    if (/br/.test(enc)) b = zlib.brotliDecompressSync(b);
    else if (/gzip/.test(enc)) b = zlib.gunzipSync(b);
    else if (/deflate/.test(enc)) b = zlib.inflateSync(b);
  } catch (e) { return { enc, text: '<decode-fail ' + e.message + '>', len: b.length }; }
  return { enc, text: b.toString('utf8'), len: b.length };
}

async function fetchText(url, h) {
  const r = await raw(url, h);
  const d = decode(r);
  return Object.assign({ status: r.status, rawLen: r.buf.length }, d);
}

(async () => {
  const f = async (url, h) => {
    const r = await fetch(url, { headers: h, redirect: 'follow' });
    return { status: r.status, text: await r.text() };
  };
  const page = await f('https://vidzy.org/serie/100757/1/1/vf', { 'User-Agent': UAC, Accept: 'text/html', Referer: 'https://cineregal.onl/' });
  const embed = (page.text.match(/(?:src|data-src)="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html)"/i) || [])[1];
  const emb = await f(embed, { 'User-Agent': UAC, Accept: 'text/html', Referer: 'https://vidzy.org/' });
  const src = (emb.text.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
  if (!src) return console.log('no src');

  const cases = [
    ['ff-none', { 'User-Agent': FF, Referer: embed, Origin: 'https://vidzy.cc' }],
    ['ff-identity', { 'User-Agent': FF, Accept: '*/*', 'Accept-Encoding': 'identity', Referer: embed, Origin: 'https://vidzy.cc' }],
    ['ff-gzip', { 'User-Agent': FF, Accept: '*/*', 'Accept-Encoding': 'gzip', Referer: embed, Origin: 'https://vidzy.cc' }],
    ['ff-browser', { 'User-Agent': FF, Accept: '*/*', 'Accept-Encoding': 'gzip, deflate, br, zstd', Referer: embed, Origin: 'https://vidzy.cc' }],
    ['chrome-br', { 'User-Agent': UAC, 'Accept-Encoding': 'gzip, deflate, br, zstd', Referer: embed, Origin: 'https://vidzy.cc' }]
  ];
  for (const [tag, h] of cases) {
    const m = await fetchText(src, h);
    const real = m.text.includes('index-v1-a1.m3u8');
    console.log(`\n[${tag}] master ${m.status} enc=${m.enc || '-'} raw=${m.rawLen} decoded=${m.len} real=${real}`);
    if (!real) continue;
    const v = m.text.split(/\r?\n/).map(s => s.trim()).find(s => s && s[0] !== '#' && /\.m3u8/i.test(s));
    const media = new URL(v, src).href;
    const p = await fetchText(media, h);
    const first = p.text.split(/\r?\n/).map(s => s.trim()).find(s => s && s[0] !== '#');
    console.log(`  media ${p.status} enc=${p.enc || '-'} raw=${p.rawLen} decoded=${p.len} segs=${(p.text.match(/#EXTINF/g) || []).length}`);
    if (!first) continue;
    const sr = await raw(new URL(first, media).href, Object.assign({ Range: 'bytes=0-4095' }, h));
    console.log(`  seg ${sr.status} enc=${sr.headers['content-encoding'] || '-'} ${sr.buf.length}b ts=${sr.buf.length > 377 && sr.buf[0] === 0x47}`);
  }
})();
