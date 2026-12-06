#!/usr/bin/env node
/* Validates the heiwastream playback chain end to end. */
const https = require('node:https');
const crypto = require('node:crypto');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const r = https.request(new URL(url), { headers: Object.assign({ 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', 'X-Requested-With': 'heiwa-web', Referer: 'https://heiwastream.fr/' }, headers) }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
    });
    r.on('error', reject);
    r.setTimeout(30000, () => r.destroy(new Error('timeout')));
    r.end();
  });
}

function zeroBits(buf) {
  let bits = 0;
  for (const byte of buf) {
    if (byte === 0) { bits += 8; continue; }
    let b = byte;
    while (!(b & 0x80)) { bits++; b = (b << 1) & 0xff; }
    return bits;
  }
  return bits;
}
function solve(challenge, bits, budgetMs) {
  const end = Date.now() + budgetMs;
  for (let nonce = 0; ; nonce++) {
    if ((nonce & 0x3ff) === 0 && Date.now() > end) return null;
    const h = crypto.createHash('sha256').update(challenge + ':' + nonce).digest();
    if (zeroBits(h) >= bits) return String(nonce);
  }
}

(async () => {
  const type = process.argv[2] || 'movie';
  const tmdb = process.argv[3] || '1400940';
  const season = process.argv[4], episode = process.argv[5];

  let linksUrl = `https://heiwastream.fr/api/v1/media/${type}/${tmdb}/links`;
  if (type === 'tv') {
    const eps = await get(`https://heiwastream.fr/api/v1/media/tv/${tmdb}/episodes?season=${season || 1}`);
    let list = null;
    try { list = JSON.parse(eps.text); } catch (_) {}
    const arr = (list && (list.episodes || list.items)) || [];
    const ep = arr.find((e) => Number(e.episodeNumber) === Number(episode || 1)) || arr[0];
    console.log('episode entry:', ep && { id: ep.id, n: ep.episodeNumber });
    if (ep && ep.id) linksUrl += `?season=${season || 1}&episodeId=${encodeURIComponent(ep.id)}`;
  }
  const lr = await get(linksUrl);
  const links = (JSON.parse(lr.text).links || []);
  console.log('links:', links.map((l) => `${l.provider}/${l.language}/${l.definition || '?'}/ok=${l.fluxOk}`).join(' | '));
  const chosen = links.find((l) => l.fluxOk !== false && /VF|FR/i.test(l.language)) ||
    links.find((l) => l.fluxOk !== false) || links[0];
  if (!chosen) return console.log('no link');
  console.log('chosen:', chosen.id, chosen.provider, chosen.language);

  const jr = await get('https://heiwastream.fr/api/v1/lecture/jeton');
  const jeton = JSON.parse(jr.text);
  console.log('jeton bits', jeton.bits, 'challenge', jeton.challenge.slice(0, 40) + '…');
  const t0 = Date.now();
  const nonce = solve(jeton.challenge, jeton.bits, 8000);
  console.log('nonce', nonce, 'in', Date.now() - t0, 'ms');
  if (!nonce) return;

  const purl = `https://heiwastream.fr/api/v1/play/${encodeURIComponent(chosen.id)}?c=${encodeURIComponent(jeton.challenge)}&n=${encodeURIComponent(nonce)}&sr=1`;
  const pr = await get(purl, { Referer: 'https://heiwastream.fr/embed/movie/' + tmdb });
  console.log('\nplay ->', pr.status, pr.text.slice(0, 900));
  let j = null; try { j = JSON.parse(pr.text); } catch (_) {}
  if (!j || (!j.hls && !j.url)) return;
  const hls = j.hls || j.url;
  console.log('\nhls', String(hls).slice(0, 300));
  const hr = await get(hls, { Referer: 'https://heiwastream.fr/' });
  console.log('hls ->', hr.status, hr.headers['content-type'], hr.text.length);
  console.log(hr.text.slice(0, 800));
})();
