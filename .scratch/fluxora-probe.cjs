#!/usr/bin/env node
/* Read-only probe of the fluxora reader chain: what the embed page ships now. */
const https = require('node:https');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const FLUX = 'https://fluxora.sbs';
const SITE = 'https://cineregal.onl';

function get(url, headers, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request(u, { method, headers: Object.assign({ 'User-Agent': UA }, headers) }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.setTimeout(20000, () => req.destroy(new Error('timeout')));
    if (body) req.write(body);
    req.end();
  });
}

(async () => {
  const tmdb = process.argv[2] || '603';
  const type = process.argv[3] || 'movie';
  const embed = FLUX + '/embed/zenix?tmdb=' + encodeURIComponent(tmdb) + '&type=' + type + '&lang=vf';
  console.log('GET', embed);
  const page = await get(embed, { Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'fr-FR,fr;q=0.9', Referer: SITE + '/' });
  console.log('status', page.status, 'bytes', page.text.length, 'type', page.headers['content-type']);
  const m = page.text.match(/INITIAL_PLAY\s*=\s*(\{[\s\S]*?\});/);
  console.log('INITIAL_PLAY found:', !!m);
  if (m) console.log('INITIAL_PLAY:', m[1].slice(0, 3000));
  const sid = (page.text.match(/embed_sid=([A-Za-z0-9]+)/) || [])[1];
  console.log('embed_sid in html:', sid || '(none)');
  const enc = page.text.match(/id="encrypted-source"[^>]*value="([^"]+)"/) || page.text.match(/value="([^"]+)"[^>]*id="encrypted-source"/);
  console.log('encrypted-source present:', !!enc);
  /* show script/API hints so the current contract is visible */
  const urls = [...new Set((page.text.match(/https?:\/\/[^\s"'<>\\]+/g) || []).filter((u) => /fluxora|stream\./i.test(u)))].slice(0, 25);
  console.log('fluxora urls in page:');
  for (const u of urls) console.log('  ' + u);
  const apis = [...new Set((page.text.match(/\/api\/[A-Za-z0-9_\/?=&.-]+/g) || []))].slice(0, 25);
  console.log('api paths in page:');
  for (const a of apis) console.log('  ' + a);
})();
