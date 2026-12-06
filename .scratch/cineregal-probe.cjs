#!/usr/bin/env node
/* Looks at how cineregal.onl links to its player for a title. */
const https = require('node:https');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const SITE = 'https://cineregal.onl';

function req(url, headers) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const r = https.request(u, { headers: Object.assign({ 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9' }, headers) }, (res) => {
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
  const target = process.argv[2] || '1400940';
  for (const p of ['/film/' + target, '/movie/' + target, '/?s=' + target, '/film/' + target + '/']) {
    const url = SITE + p;
    const r = await req(url, { Accept: 'text/html' });
    console.log('\n== GET ' + url + ' -> ' + r.status + ' ' + r.text.length + ' bytes ' + (r.headers['content-type'] || ''));
    if (r.status !== 200) continue;
    const flux = [...new Set((r.text.match(/https?:\/\/(?:fluxora|stream\.fluxora)[^\s"'<>\\]+/g) || []))];
    console.log('fluxora refs:', flux.slice(0, 8));
    const iframes = [...new Set((r.text.match(/<iframe[^>]*>/g) || []))];
    console.log('iframes:', iframes.slice(0, 5));
    const anchors = [...new Set((r.text.match(/href="[^"]*"/g) || []).filter((a) => /film|movie|watch|regarder/i.test(a)))].slice(0, 15);
    console.log('anchors:', anchors);
    const scripts = [...new Set((r.text.match(/<script[^>]+src="[^"]+"/g) || []))].slice(0, 10);
    console.log('scripts:', scripts);
    if (p === '/film/' + target) {
      console.log('title:', (r.text.match(/<title>([^<]*)<\/title>/) || [])[1]);
      console.log('snippet:', r.text.replace(/\s+/g, ' ').slice(0, 600));
    }
  }
})();
