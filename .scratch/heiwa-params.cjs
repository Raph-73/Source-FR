const https = require('node:https');
const crypto = require('node:crypto');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const r = https.request(new URL(url), { headers: Object.assign({ 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', 'X-Requested-With': 'heiwa-web', Referer: 'https://heiwastream.fr/' }, headers) }, (res) => {
      const c = [];
      res.on('data', (d) => c.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(c).toString('utf8'), raw: Buffer.concat(c) }));
    });
    r.on('error', reject);
    r.setTimeout(30000, () => r.destroy(new Error('timeout')));
    r.end();
  });
}
function zeroBits(buf) {
  let bits = 0;
  for (const b of buf) {
    if (b === 0) { bits += 8; continue; }
    let v = b; while (!(v & 0x80)) { bits++; v = (v << 1) & 0xff; }
    return bits;
  }
  return bits;
}
function solve(ch, bits) {
  for (let n = 0; ; n++) {
    if (zeroBits(crypto.createHash('sha256').update(ch + ':' + n).digest()) >= bits) return String(n);
  }
}

(async () => {
  const embed = 'https://heiwastream.fr/embed/tv/100757/s01e01?lang=vf&autoplay=1';
  const eps = await get('https://heiwastream.fr/api/v1/media/tv/100757/episodes?season=1', { Referer: embed });
  let list = null; try { list = JSON.parse(eps.text); } catch (_) {}
  const arr = (list && (list.episodes || list.items)) || [];
  const ep = arr.find((e) => Number(e.episodeNumber) === 1) || arr[0];
  console.log('eps', eps.status, 'count', arr.length, 'ep1', ep && ep.id);
  if (!ep) return;
  const lr = await get(`https://heiwastream.fr/api/v1/media/tv/100757/links?season=1&episodeId=${encodeURIComponent(ep.id)}`, { Referer: embed });
  const links = (JSON.parse(lr.text).links || []);
  console.log('links', links.map((l) => `${l.provider}/${l.language}/${l.definition || '?'}/ok=${l.fluxOk}/id=${String(l.id).slice(0, 8)}`).join(' | '));
  const chosen = links.find((l) => l.fluxOk !== false && /^VF$/i.test(l.language)) || links[0];
  if (!chosen) return;
  console.log('chosen', chosen.provider, chosen.language, chosen.id);

  const variants = {
    'pow-only': '',
    'pow-sr': '&sr=1',
    'pow-browser-ish': '&sr=1&sp=1&xv=1&v=abcdefghijklmnop',
    'pow-avec-device': '&sr=1&sp=1&xv=1&v=abcdefghijklmnop&a=ea5pvrkaovtqsrqsdr732yao',
    'pow-no-xv': '&sr=1&sp=1&v=abcdefghijklmnop'
  };
  for (const [tag, extra] of Object.entries(variants)) {
    const jr = await get('https://heiwastream.fr/api/v1/lecture/jeton', { Referer: embed });
    let j = null; try { j = JSON.parse(jr.text); } catch (_) {}
    if (!j || !j.challenge) { console.log(tag, 'jeton', jr.status, jr.text.slice(0, 120)); continue; }
    const t0 = Date.now();
    const n = solve(j.challenge, j.bits);
    const ms = Date.now() - t0;
    const purl = `https://heiwastream.fr/api/v1/play/${encodeURIComponent(chosen.id)}?c=${encodeURIComponent(j.challenge)}&n=${encodeURIComponent(n)}${extra}`;
    const pr = await get(purl, { Referer: embed, Origin: 'https://heiwastream.fr' });
    let body = pr.text.slice(0, 220).replace(/\s+/g, ' ');
    let code = '';
    try { const pj = JSON.parse(pr.text); code = pj.code || pj.error || ''; if (pj.hls) body = 'HLS ' + pj.hls; } catch (_) {}
    console.log(`${tag.padEnd(18)} jeton.bits=${j.bits} pow=${ms}ms play=${pr.status} code=${code} ${body}`);
  }
})();
