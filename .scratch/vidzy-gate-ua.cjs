const UAC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const SITE = 'https://cineregal.onl';
const VIDZY = 'https://vidzy.org';

async function get(url, h) {
  const r = await fetch(url, { headers: h, redirect: 'follow' });
  const b = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get('content-type') || '', len: b.length, text: b.toString('utf8') };
}

(async () => {
  const page = await get(VIDZY + '/serie/100757/1/1/vf', { 'User-Agent': UAC, Accept: 'text/html', Referer: SITE + '/' });
  const embed = (page.text.match(/(?:src|data-src)="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html)"/i) || [])[1];
  const emb = await get(embed, { 'User-Agent': UAC, Accept: 'text/html', Referer: VIDZY + '/' });
  const src = (emb.text.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
  if (!src) return console.log('no src');

  const uas = {
    firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0',
    safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
    edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36 Edg/137.0.0.0',
    generic: 'Mozilla/5.0',
    vlc: 'VLC/3.0.20 LibVLC/3.0.20',
    android: 'stagefright/1.2 (Linux;Android 10)',
    lavf: 'Lavf/60.16.100',
    okhttp: 'okhttp/4.12.0',
    dalvik: 'Dalvik/2.1.0 (Linux; U; Android 12)',
    dart: 'Dart/3.5 (dart:io)',
    empty: '',
    exo: 'ExoPlayerLib/2.19.1',
    curl: 'curl/8.7.1'
  };
  const aes = ['identity', 'gzip', 'gzip, deflate', 'gzip, deflate, br, zstd'];

  for (const [name, ua] of Object.entries(uas)) {
    const row = [];
    for (const ae of aes) {
      const h = { 'Accept-Encoding': ae, Referer: embed, Origin: 'https://vidzy.cc' };
      if (ua !== '') h['User-Agent'] = ua;
      let r;
      try { r = await get(src, h); } catch (e) { row.push(`${ae}=THROW`); continue; }
      const isReal = r.text.includes('index-v1-a1.m3u8');
      const isDecoy = r.text.includes('index.m3u8') && !isReal;
      row.push(`${ae}=${isReal ? 'REAL' : isDecoy ? 'decoy' : r.status}`);
    }
    console.log(name.padEnd(8), row.join(' | '));
  }
})();
