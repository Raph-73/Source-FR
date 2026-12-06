const https = require('node:https');
const crypto = require('node:crypto');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const r = https.request(new URL(url), { headers: Object.assign({ 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', 'X-Requested-With': 'heiwa-web', Referer: 'https://heiwastream.fr/' }, headers) }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
    });
    r.on('error', reject); r.setTimeout(25000, () => r.destroy(new Error('timeout'))); r.end();
  });
}
function zeroBits(buf) { let bits = 0; for (const b of buf) { if (b === 0) { bits += 8; continue; } let v = b; while (!(v & 0x80)) { bits++; v = (v << 1) & 255; } return bits; } return bits; }
function solve(ch, bits) { for (let n = 0; ; n++) { if (zeroBits(crypto.createHash('sha256').update(ch + ':' + n).digest()) >= bits) return String(n); } }
async function chain(season, episode) {
  const embed = `https://heiwastream.fr/embed/tv/100757/s${String(season).padStart(2,'0')}e${String(episode).padStart(2,'0')}?lang=vf&autoplay=1`;
  const page = await get(embed, { Accept: 'text/html', Referer: 'https://cineregal.onl/' });
  console.log(`S${season}E${episode} page`, page.status, page.text.length, 'cf:', page.headers['cf-mitigated'] || '-');
  const eps = await get(`https://heiwastream.fr/api/v1/media/tv/100757/episodes?season=${season}`);
  let list = null; try { list = JSON.parse(eps.text); } catch (_) {}
  const arr = (list && (list.episodes || list.items)) || [];
  const ep = arr.find(e => Number(e.episodeNumber) === episode) || arr[0];
  console.log(' ep entry', ep && ep.id);
  const linksUrl = `https://heiwastream.fr/api/v1/media/tv/100757/links?season=${season}&episodeId=${encodeURIComponent(ep.id)}`;
  const lr = await get(linksUrl);
  let links = []; try { links = JSON.parse(lr.text).links || []; } catch (_) {}
  console.log(' links', links.map(l => `${l.provider}/${l.language}/${l.definition}/ok=${l.fluxOk}`).join(' | '));
  const v = links.find(l => l.provider === 'vidzy' && l.fluxOk !== false);
  if (!v) { console.log(' no vidzy link'); return; }
  const jr = await get('https://heiwastream.fr/api/v1/lecture/jeton');
  const j = JSON.parse(jr.text);
  const n = solve(j.challenge, j.bits);
  const purl = `https://heiwastream.fr/api/v1/play/${encodeURIComponent(v.id)}?c=${encodeURIComponent(j.challenge)}&n=${encodeURIComponent(n)}&sr=1`;
  const pr = await get(purl, { Referer: embed });
  console.log(' play ->', pr.status, pr.text.slice(0, 200));
  let pj = null; try { pj = JSON.parse(pr.text); } catch (_) {}
  if (!pj || !pj.hls) return;
  let hls = pj.hls;
  console.log(' hls', hls.slice(0, 220));
  const kr = await get('https://heiwastream.fr/api/v1/vidzy-cle', { Referer: embed });
  let gk = ''; try { gk = JSON.parse(kr.text).gk || ''; } catch (_) {}
  console.log(' gk', gk ? gk.slice(0, 24) + '…' : '(none)');
  for (const [tag, u, ref] of [
    ['plain+embedref', hls, embed],
    ['gk+embedref', gk ? hls + (hls.includes('?') ? '&' : '?') + 'gk=' + encodeURIComponent(gk) : hls, embed],
    ['gk+heiwaref', gk ? hls + (hls.includes('?') ? '&' : '?') + 'gk=' + encodeURIComponent(gk) : hls, 'https://heiwastream.fr/'],
    ['plain+no-ref', hls, ''],
  ]) {
    const hr = await get(u, { Referer: ref, Accept: 'application/vnd.apple.mpegurl,*/*' });
    console.log(`  [${tag}] ${hr.status} ${hr.headers['content-type']} ${hr.text.length}b`);
    if (hr.text.length > 200) console.log('   ', hr.text.slice(0, 300).replace(/\n/g, ' | '));
  }
}
(async () => { for (const ep of [1,2,3]) await chain(1, ep); })();
