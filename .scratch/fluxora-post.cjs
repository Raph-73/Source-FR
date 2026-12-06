#!/usr/bin/env node
/* Exercises the fluxora play API exactly like the page does, for one title. */
const https = require('node:https');
const SITE = 'https://cineregal.onl';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function req(url, headers, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const r = https.request(new URL(url), { method, headers: Object.assign({ 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9' }, headers) }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
    });
    r.on('error', reject);
    r.setTimeout(40000, () => r.destroy(new Error('timeout')));
    if (body) r.write(body);
    r.end();
  });
}

(async () => {
  const id = process.argv[2] || '1400940';
  const embed = 'https://fluxora.sbs/embed/zenix?tmdb=' + id + '&type=movie&lang=vf';
  const page = await req(embed, { Accept: 'text/html', Referer: SITE + '/' });
  const sidC = (page.text.match(/const SID = "([^"]+)"/) || [])[1] || '';
  const sidQ = (page.text.match(/[?&]embed_sid=([A-Za-z0-9]+)/) || [])[1] || '';
  const playM = page.text.match(/const INITIAL_PLAY = (null|\{[\s\S]*?\});/);
  const lanes = ['s1', 's2', 's3'];
  console.log('id', id, 'SID const:', sidC || '(none)', 'embed_sid:', sidQ || '(none)', 'INITIAL_PLAY:', playM ? playM[1].slice(0, 80) : '(pattern miss)');

  for (const sid of [sidC, sidQ].filter((v, i, a) => v && a.indexOf(v) === i)) {
    for (const lane of lanes) {
      const url = 'https://fluxora.sbs/api/embed-player/play?reader_source=' + lane;
      const body = JSON.stringify({ sid, lang: 'vf', embed_mobile: 0, source: lane });
      const r = await req(url, {
        Accept: 'application/json', 'Content-Type': 'application/json',
        Referer: embed, Origin: 'https://fluxora.sbs'
      }, 'POST', body);
      console.log('\nPOST lane=' + lane + ' sid=' + sid.slice(0, 8) + '… -> ' + r.status + ' ' + r.text.length + 'b');
      console.log('  ' + r.text.slice(0, 400));
      if (r.status === 200) {
        try {
          const j = JSON.parse(r.text);
          if (j.stream_url) console.log('  stream_url: ' + j.stream_url.slice(0, 160));
        } catch (_) {}
      }
    }
  }
})();
