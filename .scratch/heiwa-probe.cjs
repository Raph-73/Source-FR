#!/usr/bin/env node
/* Inspects the heiwastream embed page for its media source. */
const https = require('node:https');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function req(url, headers) {
  return new Promise((resolve, reject) => {
    const r = https.request(new URL(url), { headers: Object.assign({ 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9' }, headers) }, (res) => {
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
  const url = process.argv[2];
  const referer = process.argv[3] || 'https://fluxora.sbs/';
  const r = await req(url, { Accept: 'text/html', Referer: referer });
  console.log('status', r.status, 'bytes', r.text.length, r.headers['content-type'], 'cf:', r.headers['cf-mitigated'] || '(no)');
  require('fs').writeFileSync('.scratch/heiwa-embed.html', r.text);
  const keys = ['m3u8', 'HLS', 'video', 'source', 'stream', 'iframe', 'file:', 'player', 'data-', 'secours', '/assets/'];
  for (const k of keys) {
    const i = r.text.indexOf(k);
    if (i >= 0) console.log('\n[' + k + ' @' + i + '] ' + r.text.slice(Math.max(0, i - 150), i + 350).replace(/\s+/g, ' '));
  }
  const urls = [...new Set((r.text.match(/https?:\/\/[^\s"'<>\\]+/g) || []))].slice(0, 20);
  console.log('\nurls:', urls);
})();
