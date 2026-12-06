#!/usr/bin/env node
/* Full chain with lane support, mirroring the reader's retry contract. */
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
  const lane = process.argv[3] || 's3';
  const type = process.argv[4] || 'movie';
  const extras = process.argv[5] || '';
  const embed = 'https://fluxora.sbs/embed/zenix?tmdb=' + id + '&type=' + type + '&lang=vf' + extras;
  const page = await req(embed, { Accept: 'text/html', Referer: SITE + '/' });
  const sid = (page.text.match(/const SID = "([^"]+)"/) || [])[1] || '';
  const init = (page.text.match(/const INITIAL_PLAY = (null|\{[\s\S]*?\});/) || [])[1];
  console.log('sid', sid, 'INITIAL_PLAY', (init || '').slice(0, 200));

  let streamUrl = '';
  if (lane === 'initial' && init && init !== 'null') {
    try { streamUrl = JSON.parse(init).stream_url || ''; } catch (_) {}
  }
  if (!streamUrl) {
    const start = Date.now();
    while (Date.now() - start < 30000) {
      const r = await req('https://fluxora.sbs/api/embed-player/play?reader_source=' + lane, {
        Accept: 'application/json', 'Content-Type': 'application/json', Referer: embed, Origin: 'https://fluxora.sbs'
      }, 'POST', JSON.stringify({ sid, lang: 'vf', embed_mobile: 0, source: lane }), 12000);
      let j = {}; try { j = JSON.parse(r.text); } catch (_) {}
      if (r.status === 200 && j.stream_url) { streamUrl = j.stream_url; break; }
      if (j.error && j.error !== 'warming' && j.error !== 'non_indexed') { console.log('play error', r.status, r.text); break; }
      await sleep(1500);
    }
  }
  console.log('streamUrl', streamUrl ? streamUrl.slice(0, 140) : '(none)');
  if (!streamUrl) return;

  const sp = await req(streamUrl, { Accept: 'text/html', Referer: embed });
  console.log('embed-stream', sp.status, sp.text.length, sp.headers['content-type']);
  const enc = sp.text.match(/id="encrypted-source"[^>]*value="([^"]+)"/) || sp.text.match(/value="([^"]+)"[^>]*id="encrypted-source"/);
  let hlsSrc = '';
  if (enc) hlsSrc = Buffer.from(enc[1], 'base64').toString('utf8');
  else {
    const alt = sp.text.match(/"stream_url"\s*:\s*"([^"]+)"/) || sp.text.match(/https?:\/\/[^"'\\\s]+\.m3u8[^"'\\\s]*/);
    if (alt) hlsSrc = alt[1] || alt[0];
  }
  console.log('hls source:', hlsSrc || '(none)');
  if (!hlsSrc) {
    console.log('page snippet:', sp.text.replace(/\s+/g, ' ').slice(0, 800));
    return;
  }
  const hls = await req(hlsSrc, { Referer: 'https://fluxora.sbs/' });
  console.log('playlist', hls.status, hls.headers['content-type'], hls.text.length);
  console.log(hls.text.slice(0, 900));
  if (hls.text.indexOf('#EXT-X-STREAM-INF') >= 0) {
    const lines = hls.text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (!/^#EXT-X-STREAM-INF/i.test(lines[i].trim())) continue;
      const uri = lines.slice(i + 1).find((l) => l.trim() && l.trim()[0] !== '#');
      if (!uri) continue;
      const abs = new URL(uri.trim(), hlsSrc).toString();
      const vr = await req(abs, { Referer: 'https://fluxora.sbs/' });
      console.log('variant', (lines[i].match(/RESOLUTION=\d+x\d+/) || [])[0], '->', vr.status, vr.headers['content-type'], vr.text.length, '|', vr.text.slice(0, 120).replace(/\s+/g, ' '));
    }
  }
})();
