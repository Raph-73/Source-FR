#!/usr/bin/env node
/* Decodes the encrypted source and probes the resulting HLS master. */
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
  const extra = type === 'tv' ? '&season=' + (process.argv[4] || 1) + '&episode=' + (process.argv[5] || 1) : '';
  const embed = FLUX + '/embed/zenix?tmdb=' + encodeURIComponent(tmdb) + '&type=' + type + '&lang=vf' + extra;
  const page = await req(embed, { Accept: 'text/html', Referer: SITE + '/' });
  const pm = page.text.match(/INITIAL_PLAY\s*=\s*(\{[\s\S]*?\});/);
  if (!pm) return console.log('NO INITIAL_PLAY');
  const play = JSON.parse(pm[1]);
  console.log('INITIAL_PLAY ok=' + play.ok + ' provider=' + play.provider);
  console.log('sources=' + JSON.stringify(play.sources));

  const sp = await req(play.stream_url, { Accept: 'text/html', Referer: embed });
  const enc = sp.text.match(/id="encrypted-source"[^>]*value="([^"]+)"/) || sp.text.match(/value="([^"]+)"[^>]*id="encrypted-source"/);
  if (!enc) return console.log('NO encrypted-source, status', sp.status);
  const decoded = Buffer.from(enc[1], 'base64').toString('utf8');
  console.log('\ndecoded source:', decoded);

  const hls = await req(decoded, { Referer: FLUX + '/' });
  console.log('\nGET playlist ->', hls.status, hls.headers['content-type'], hls.text.length, 'bytes');
  console.log(hls.text.slice(0, 2500));
  if (hls.text.indexOf('#EXT-X-STREAM-INF') >= 0) {
    const lines = hls.text.split(/\r?\n/);
    const vars = [];
    for (let i = 0; i < lines.length; i++) {
      if (!/^#EXT-X-STREAM-INF/i.test(lines[i].trim())) continue;
      const uri = lines.slice(i + 1).find((l) => l.trim() && l.trim()[0] !== '#');
      if (uri) vars.push({ inf: lines[i].trim(), uri: uri.trim() });
    }
    for (const v of vars) {
      const abs = v.uri.startsWith('http') ? v.uri : new URL(v.uri, decoded).toString();
      const vr = await req(abs, { Referer: FLUX + '/' });
      console.log('\nvariant', v.inf.match(/RESOLUTION=\d+x\d+/)?.[0], '->', vr.status, vr.headers['content-type'], vr.text.length, 'bytes');
      console.log(' ', vr.text.slice(0, 300).replace(/\s+/g, ' '));
    }
  }
})();
