const UAC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const SITE = 'https://cineregal.onl';
const VIDZY = 'https://vidzy.org';

async function get(url, h) {
  const t0 = Date.now();
  const r = await fetch(url, { headers: h, redirect: 'follow' });
  const b = Buffer.from(await r.arrayBuffer());
  return {
    status: r.status,
    type: r.headers.get('content-type') || '',
    enc: r.headers.get('content-encoding') || '',
    len: b.length,
    text: b.toString('utf8'),
    ms: Date.now() - t0
  };
}

(async () => {
  const page = await get(VIDZY + '/serie/100757/1/1/vf', {
    'User-Agent': UAC, Accept: 'text/html', Referer: SITE + '/'
  });
  const embed = (page.text.match(/(?:src|data-src)="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html)"/i) || [])[1];
  console.log('page', page.status, 'embed', embed);
  const emb = await get(embed, { 'User-Agent': UAC, Accept: 'text/html', Referer: VIDZY + '/' });
  const src = (emb.text.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
  console.log('embed', emb.status, 'src', src);
  if (!src) return;

  const ref = { Referer: embed, Origin: 'https://vidzy.cc' };
  const cases = [
    ['current-probe', Object.assign({ 'User-Agent': UAC, Accept: 'application/vnd.apple.mpegurl,*/*' }, ref)],
    ['current-player', Object.assign({ 'User-Agent': UAC }, ref)],
    ['browser-ae', Object.assign({ 'User-Agent': UAC, 'Accept-Encoding': 'gzip, deflate, br, zstd' }, ref)],
    ['dart-gzip', Object.assign({ 'User-Agent': UAC, 'Accept-Encoding': 'gzip' }, ref)],
    ['dart-gzip-deflate', Object.assign({ 'User-Agent': UAC, 'Accept-Encoding': 'gzip, deflate' }, ref)],
    ['identity', Object.assign({ 'User-Agent': UAC, 'Accept-Encoding': 'identity' }, ref)],
    ['exo-plain', { 'User-Agent': 'ExoPlayerLib/2.19.1' }],
    ['exo-browser-ae', Object.assign({ 'User-Agent': UAC, Accept: '*/*', 'Accept-Encoding': 'gzip' }, ref)],
    ['no-ua-gzip', { 'Accept-Encoding': 'gzip' }],
    ['full-chrome', Object.assign({
      'User-Agent': UAC, Accept: '*/*', 'Accept-Language': 'fr-FR,fr;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br, zstd',
      'Sec-Fetch-Dest': 'empty', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Site': 'cross-site'
    }, ref)]
  ];

  for (const [tag, h] of cases) {
    let m;
    try { m = await get(src, h); } catch (e) { console.log(`\n[${tag}] master THROW ${e.message}`); continue; }
    const variants = m.text.split(/\r?\n/).map(s => s.trim()).filter(s => s && s[0] !== '#');
    console.log(`\n[${tag}] master ${m.status} ${m.type} enc=${m.enc || '-'} ${m.len}b ${m.ms}ms variant=${variants[0] || '-'}`);
    if (m.status !== 200 || !m.text.startsWith('#EXTM3U')) continue;
    const v = variants.find(u => /\.m3u8/i.test(u));
    if (!v) continue;
    const media = new URL(v, src).href;
    let p;
    try { p = await get(media, h); } catch (e) { console.log(`  media THROW ${e.message}`); continue; }
    const segs = (p.text.match(/#EXTINF/g) || []).length;
    const first = p.text.split(/\r?\n/).map(s => s.trim()).find(s => s && s[0] !== '#');
    console.log(`  media ${p.status} enc=${p.enc || '-'} ${p.len}b segs=${segs}`);
    if (!first) { console.log('  no segment'); continue; }
    const seg = await get(new URL(first, media).href, Object.assign({ Range: 'bytes=0-4095' }, h));
    console.log(`  seg ${seg.status} ${seg.type} ${seg.len}b ts=${seg.len > 377 && seg.text.charCodeAt(0) === 0x47}`);
  }
})();
