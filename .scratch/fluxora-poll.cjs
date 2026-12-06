#!/usr/bin/env node
/* Polls the play API like the reader page does, per lane. */
const https = require('node:https');
const SITE = 'https://cineregal.onl';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function req(url, headers, method = 'GET', body = null, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const r = https.request(new URL(url), { method, headers: Object.assign({ 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9' }, headers) }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
    });
    r.on('error', reject);
    r.setTimeout(timeoutMs, () => r.destroy(new Error('timeout')));
    if (body) r.write(body);
    r.end();
  });
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

(async () => {
  const id = process.argv[2] || '1400940';
  const budget = Number(process.argv[3] || 40000);
  const embed = 'https://fluxora.sbs/embed/zenix?tmdb=' + id + '&type=movie&lang=vf';
  const page = await req(embed, { Accept: 'text/html', Referer: SITE + '/' });
  const sid = (page.text.match(/const SID = "([^"]+)"/) || [])[1] || '';
  console.log('SID', sid);

  for (const lane of ['s3', 's1', 's2']) {
    const start = Date.now();
    let last = '';
    while (Date.now() - start < budget) {
      const r = await req('https://fluxora.sbs/api/embed-player/play?reader_source=' + lane, {
        Accept: 'application/json', 'Content-Type': 'application/json', Referer: embed, Origin: 'https://fluxora.sbs'
      }, 'POST', JSON.stringify({ sid, lang: 'vf', embed_mobile: 0, source: lane }), 12000);
      last = r.status + ' ' + r.text.slice(0, 200);
      if (r.status === 200) {
        console.log(lane + ' OK after ' + (Date.now() - start) + 'ms: ' + r.text.slice(0, 400));
        break;
      }
      let e = '';
      try { e = JSON.parse(r.text).error || ''; } catch (_) {}
      if (e !== 'warming') {
        console.log(lane + ' stopped after ' + (Date.now() - start) + 'ms: ' + last);
        break;
      }
      await sleep(2000);
    }
    if (Date.now() - start >= budget) console.log(lane + ' budget exhausted, last: ' + last);
  }
})();
