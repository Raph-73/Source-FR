#!/usr/bin/env node
/* Simplified vidzy chain: site embed -> vidzy embed -> gk -> HLS. */
const https = require('node:https');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const r = https.request(new URL(url), { headers: Object.assign({ 'User-Agent': UA, Accept: 'text/html,application/json,*/*', 'Accept-Language': 'fr-FR,fr;q=0.9' }, headers) }, (res) => {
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
  const tmdb = process.argv[2] || '1400940';
  const host = process.argv[3] || 'vidzy.org';
  const page = await get(`https://${host}/movie/${tmdb}/vf`, { Referer: 'https://cineregal.onl/' });
  console.log('site page', page.status, page.text.length, page.headers['content-type']);
  const iframe = (page.text.match(/src="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+)"/) || [])[1];
  console.log('iframe', iframe || '(none)');
  if (!iframe) return console.log(page.text.replace(/\s+/g, ' ').slice(0, 300));

  const emb = await get(iframe, { Referer: `https://${host}/` });
  console.log('embed', emb.status, emb.text.length);
  const src = (emb.text.match(/sources:\s*\[\{src:\s*"([^"]+)"/) || [])[1];
  console.log('hls raw', src ? src.slice(0, 120) : '(none)');
  if (!src) return console.log(emb.text.replace(/\s+/g, ' ').slice(0, 300));

  const kr = await get('https://heiwastream.fr/api/v1/vidzy-cle', { Referer: 'https://heiwastream.fr/', 'X-Requested-With': 'heiwa-web', Accept: 'application/json' });
  console.log('gk endpoint', kr.status, kr.text.slice(0, 160));
  let gk = '';
  try { gk = JSON.parse(kr.text).gk || ''; } catch (_) {}

  const signed = src + (gk ? (src.indexOf('?') >= 0 ? '&' : '?') + 'gk=' + encodeURIComponent(gk) : '');
  const hr = await get(signed, { Referer: `https://${host}/`, Accept: 'application/vnd.apple.mpegurl,*/*' });
  console.log('master', hr.status, hr.headers['content-type'], hr.text.length);
  console.log(hr.text.slice(0, 700));
  if (hr.text.indexOf('#EXT-X-STREAM-INF') >= 0) {
    const lines = hr.text.split(/\r?\n/);
    const uri = lines[lines.findIndex((l) => /^#EXT-X-STREAM-INF/i.test(l.trim())) + 1];
    const abs = new URL(uri.trim(), signed).toString();
    const vr = await get(abs, { Referer: `https://${host}/`, Accept: 'application/vnd.apple.mpegurl,*/*' });
    console.log('variant', vr.status, vr.headers['content-type'], vr.text.length, '|', vr.text.slice(0, 160).replace(/\s+/g, ' '));
  }
})();
