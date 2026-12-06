#!/usr/bin/env node
/* Follows the reader chain for one title and reports each hop. */
const https = require('node:https');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const FLUX = 'https://fluxora.sbs';
const SITE = 'https://cineregal.onl';

function req(url, headers, method = 'GET', body = null) {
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
  const extra = type === 'tv' ? '&season=1&episode=1' : '';
  const embed = FLUX + '/embed/zenix?tmdb=' + encodeURIComponent(tmdb) + '&type=' + type + '&lang=vf' + extra;
  const page = await req(embed, { Accept: 'text/html', Referer: SITE + '/' });
  const play = JSON.parse(page.text.match(/INITIAL_PLAY\s*=\s*(\{[\s\S]*?\});/)[1]);
  console.log('INITIAL_PLAY ok=' + play.ok + ' mode=' + play.mode + ' provider=' + play.provider);
  console.log('stream_url =', play.stream_url);

  const sp = await req(play.stream_url, { Accept: 'text/html', Referer: embed });
  console.log('\nGET embed-stream ->', sp.status, sp.text.length, 'bytes', sp.headers['content-type']);
  const enc = sp.text.match(/id="encrypted-source"[^>]*value="([^"]+)"/) || sp.text.match(/value="([^"]+)"[^>]*id="encrypted-source"/);
  console.log('encrypted-source:', enc ? enc[1].slice(0, 120) + '...' : '(none)');
  const m3u8 = [...new Set((sp.text.match(/https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*/g) || []))];
  console.log('m3u8 urls:', m3u8);
  console.log('stream.fluxora refs:', [...new Set((sp.text.match(/https?:\/\/stream\.fluxora\.sbs[^\s"'<>\\]+/g) || []))].slice(0, 10));
  const apis = [...new Set((sp.text.match(/\/api\/[A-Za-z0-9_\/?=&.-]+/g) || []))].slice(0, 30);
  console.log('api paths:', apis);
  console.log('\nfirst 1200 chars of embed-stream body:\n' + sp.text.slice(0, 1200).replace(/\s+/g, ' '));
})();
