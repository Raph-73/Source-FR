const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const BASE = 'https://u14.vidzy.org/hls2/06/00053/,ky8btnn1gi5h_n,.urlset/';
const QS = '?t=15kxrk3wVtIsNjJcpXeq0_T9omAj07zzGxlaAtKbJ-o&s=1794397660&e=14400&f=267738&i=0.0&sp=0&fr=ky8btnn1gi5h';
const REAL = { 'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate, br, zstd', Referer: 'https://vidzy.cc/', Origin: 'https://vidzy.cc' };
const NICELIKE = { 'User-Agent': 'ExoPlayerLib/2.19.1' };
const NOUA = {};
const UAONLY = { 'User-Agent': UA };

async function get(url, h) {
  const r = await fetch(url, { headers: h, redirect: 'follow' });
  const b = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get('content-type') || '', len: b.length, text: b.toString('utf8') };
}

(async () => {
  const m = await get(BASE + 'master.m3u8' + QS, REAL);
  console.log('master REAL', m.status, m.len);
  fs.writeFileSync('.scratch/vidzy-real-master.m3u8', m.text);
  const mediaUri = m.text.split(/\r?\n/).map(s => s.trim()).find(s => s && s[0] !== '#');
  const media = new URL(mediaUri, BASE + 'master.m3u8' + QS).href;
  console.log('media url', media);
  for (const [tag, h] of [['real-headers', REAL], ['exo-like', NICELIKE], ['no-ua', NOUA], ['chrome-ua', UAONLY]]) {
    const p = await get(media, h);
    const seg = p.text.split(/\r?\n/).map(s => s.trim()).find(s => s && s[0] !== '#');
    console.log(`\n[${tag}] media ${p.status} ${p.type} ${p.len}b exthls=${p.text.startsWith('#EXTM3U')} segs=${(p.text.match(/#EXTINF/g) || []).length}`);
    if (!seg) continue;
    const sg = await get(new URL(seg, media).href, Object.assign({ Range: 'bytes=0-4095' }, h));
    console.log(`  seg ${sg.status} ${sg.type} ${sg.len}b ts=${sg.text.charCodeAt(0) === 0x47}`);
  }
})();
