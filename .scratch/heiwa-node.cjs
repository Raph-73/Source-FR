#!/usr/bin/env node
/* Validates: links -> jeton -> PoW -> play -> vidzy gk -> HLS. */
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
    r.setTimeout(25000, () => r.destroy(new Error('timeout')));
    r.end();
  });
}
function zeroBits(buf) { let bits = 0; for (const b of buf) { if (b === 0) { bits += 8; continue; } let v = b; while (!(v & 0x80)) { bits++; v = (v << 1) & 255; } return bits; } return bits; }
function solve(ch, bits) { for (let n = 0; ; n++) { if (zeroBits(crypto.createHash('sha256').update(ch + ':' + n).digest()) >= bits) return String(n); } }

(async () => {
  const type = process.argv[2] || 'movie';
  const tmdb = process.argv[3] || '1400940';
  const visitor = 'tgtlxpc20nspf8oa';
  const lr = await get(`https://heiwastream.fr/api/v1/media/${type}/${tmdb}/links`, { Referer: 'https://heiwastream.fr/embed/movie/' + tmdb });
  const links = JSON.parse(lr.text).links || [];
  console.log('links status', lr.status, links.map((l) => l.provider + '/' + l.language).join(', '));
  const usable = links.filter((l) => l.fluxOk !== false);
  const order = usable.sort((a, b) => (b.prefere ? 1 : 0) - (a.prefere ? 1 : 0) || (/^VF$/.test(b.language) ? 1 : 0) - (/^VF$/.test(a.language) ? 1 : 0));

  for (const link of order.slice(0, 3)) {
    const j = JSON.parse((await get('https://heiwastream.fr/api/v1/lecture/jeton', { Referer: 'https://heiwastream.fr/embed/movie/' + tmdb })).text);
    const n = solve(j.challenge, j.bits);
    const purl = `https://heiwastream.fr/api/v1/play/${encodeURIComponent(link.id)}?c=${encodeURIComponent(j.challenge)}&n=${encodeURIComponent(n)}&sr=1&v=${visitor}`;
    const pr = await get(purl, { Referer: 'https://heiwastream.fr/embed/movie/' + tmdb });
    console.log('\nplay ' + link.provider + '/' + link.language + ' -> ' + pr.status + ' ' + pr.text.slice(0, 120));
    if (pr.status !== 200) continue;
    const pj = JSON.parse(pr.text);
    if (!pj.hls) continue;
    let hls = pj.hls;
    const host = new URL(hls).hostname;
    if (/vidzy\.(?:cc|org|live)$/.test(host)) {
      const kr = await get('https://heiwastream.fr/api/v1/vidzy-cle', { Referer: 'https://heiwastream.fr/embed/movie/' + tmdb });
      let gk = '';
      try { gk = JSON.parse(kr.text).gk || ''; } catch (_) {}
      console.log('gk', gk.slice(0, 20) + '…');
      if (gk) hls += (hls.indexOf('?') >= 0 ? '&' : '?') + 'gk=' + encodeURIComponent(gk);
    }
    const hr = await get(hls, { Referer: 'https://heiwastream.fr/', Accept: 'application/vnd.apple.mpegurl,*/*' });
    console.log('hls ->', hr.status, hr.headers['content-type'], hr.text.length);
    console.log(hr.text.slice(0, 500));
    if (hr.text.indexOf('#EXT-X-STREAM-INF') >= 0) {
      const lines = hr.text.split(/\r?\n/);
      for (let i = 0; i < lines.length && i < 12; i++) if (/^#EXT-X-STREAM-INF/i.test(lines[i].trim())) console.log(' ', lines[i].trim().slice(0, 120));
    }
    break;
  }
})();
