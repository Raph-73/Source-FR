#!/usr/bin/env node
/* Dumps the fluxora embed page's state markers for one title. */
const https = require('node:https');
const SITE = 'https://cineregal.onl';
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
  const id = process.argv[2] || '1400940';
  const embed = 'https://fluxora.sbs/embed/zenix?tmdb=' + id + '&type=movie&lang=vf';
  const r = await req(embed, { Accept: 'text/html', Referer: SITE + '/' });
  const t = r.text;
  console.log('status', r.status, 'bytes', t.length);
  const markers = ['INITIAL_PLAY', 'embed_sid', 'unavailable', 'indisponible', 'Aucune', 'no source', 'not found', 'availability', 'sources', 'provider', 'embed_play'];
  for (const m of markers) {
    const i = t.indexOf(m);
    console.log(m.padEnd(14), i >= 0 ? 'yes @' + i : 'no');
    if (i >= 0) console.log('   ...' + t.slice(Math.max(0, i - 200), i + 400).replace(/\s+/g, ' '));
  }
  console.log('\nscript srcs:', [...new Set((t.match(/<script[^>]+src="[^"]+"/g) || []))].slice(0, 20));
  const inline = [...t.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  console.log('inline scripts:', inline.length);
  inline.forEach((s, i) => { if (s.length > 80) console.log('\n--- inline ' + i + ' (' + s.length + ') ---\n' + s.replace(/\s+/g, ' ').slice(0, 1500)); });
})();
