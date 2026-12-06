#!/usr/bin/env node
/* Probe vidzy chain and HLS behaviour with several header sets. */
const https = require('node:https');
const { execFileSync } = require('node:child_process');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function get(url, headers, method = 'GET') {
  return new Promise((resolve, reject) => {
    const r = https.request(new URL(url), { method, headers: Object.assign({ 'User-Agent': UA }, headers || {}) }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
    });
    r.on('error', reject);
    r.setTimeout(20000, () => r.destroy(new Error('timeout')));
    r.end();
  });
}

(async () => {
  const tmdb = process.argv[2] || '1101412';
  const page = await get(`https://vidzy.org/movie/${tmdb}/vf`, { Referer: 'https://cineregal.onl/', Accept: 'text/html' });
  const iframe = (page.text.match(/src="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+)"/) || [])[1];
  console.log('page', page.status, 'iframe', iframe || '(none)');
  if (!iframe) return;
  const emb = await get(iframe, { Referer: `https://vidzy.org/`, Accept: 'text/html' });
  const src = (emb.text.match(/sources:\s*\[\{src:\s*"([^"]+)"/) || [])[1];
  console.log('embed', emb.status, 'hls', src ? src.slice(0, 100) : '(none)');
  if (!src) return;
  const host = new URL(src).host;
  const referer = iframe.replace(/[^/]*$/, '');
  const sets = [
    ['bare', {}],
    ['embed-referer', { Referer: iframe }],
    ['page-referer', { Referer: `https://vidzy.org/movie/${tmdb}/vf`, Origin: 'https://vidzy.org' }],
    ['browser', { Referer: iframe, Origin: 'https://vidzy.org', Accept: 'application/vnd.apple.mpegurl,*/*', 'Sec-Fetch-Dest': 'empty', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Site': 'cross-site' }],
  ];
  for (const [label, h] of sets) {
    try {
      const r = await get(src, h);
      const text = r.text.replace(/\s+/g, ' ').trim();
      console.log(label, r.status, r.headers['content-type'], r.text.length, '|', text.slice(0, 120));
    } catch (e) { console.log(label, 'ERR', e.message); }
  }
  // curl (Windows schannel) with browser headers
  try {
    const out = execFileSync('curl.exe', ['-sS', '--max-time', '20', '-A', UA, '-e', iframe, '-o', process.platform === 'win32' ? 'NUL' : '/dev/null', '-w', '%{http_code} %{content_type} %{size_download}', src], { encoding: 'utf8' });
    console.log('curl', out);
  } catch (e) { console.log('curl ERR', String(e.message).slice(0, 120)); }
})();
