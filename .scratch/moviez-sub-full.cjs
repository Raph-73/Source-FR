const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const MOVIEZ = 'https://api.moviez.ac';

async function get(url, headers) {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': UA, Referer: MOVIEZ + '/', Accept: 'text/html,application/json,*/*' }, headers || {}), redirect: 'follow' });
  return { status: r.status, text: await r.text(), type: r.headers.get('content-type') || '' };
}

(async () => {
  for (const ep of [1, 2]) {
    const pageUrl = MOVIEZ + `/serie/100757/1/${ep}?lang=vostfr`;
    const p = await get(pageUrl);
    const p2 = JSON.parse(p.text.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/)[1]);
    const s = await fetch(MOVIEZ + '/api/v2/stream', { method: 'POST', headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/json', Referer: pageUrl, Origin: MOVIEZ }, body: JSON.stringify({ t: p2.t }) });
    const j = await s.json();
    console.log(`\n===== EP${ep} sub`, j.hls);
    const m = await get(j.hls, { Accept: 'application/vnd.apple.mpegurl,*/*', Referer: MOVIEZ + '/' });
    console.log(m.status, m.type);
    console.log(m.text);
    const lines = m.text.split(/\r?\n/).map(x => x.trim());
    const media = lines.find(x => x && x[0] !== '#' && !/^#EXT-X-I-FRAME/i.test(x) && /m3u8/i.test(x));
    if (media) {
      const pl = await get(new URL(media, j.hls).href, { Referer: j.hls });
      console.log(' media', pl.status, pl.text.length, 'first lines:', pl.text.split(/\r?\n/).slice(0, 8));
      const seg = pl.text.split(/\r?\n/).map(x => x.trim()).find(x => x && x[0] !== '#');
      if (seg) {
        const su = new URL(seg, new URL(media, j.hls).href).href;
        const sg = await fetch(su, { headers: { 'User-Agent': UA, Referer: j.hls, Range: 'bytes=0-4095' } });
        const b = Buffer.from(await sg.arrayBuffer());
        console.log(' seg', sg.status, sg.headers.get('content-type'), b.length, 'ts', b[0] === 0x47);
      }
    }
  }
})();
