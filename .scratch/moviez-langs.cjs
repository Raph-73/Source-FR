const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const MOVIEZ = 'https://api.moviez.ac';

async function get(url, headers) {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': UA, Referer: MOVIEZ + '/', Accept: 'text/html,application/json' }, headers || {}), redirect: 'follow' });
  return { status: r.status, type: r.headers.get('content-type') || '', text: await r.text() };
}

(async () => {
  for (const [tag, url] of [
    ['EP1-vf', MOVIEZ + '/serie/100757/1/1?lang=vf'],
    ['EP1-vostfr', MOVIEZ + '/serie/100757/1/1?lang=vostfr'],
    ['EP2-vostfr', MOVIEZ + '/serie/100757/1/2?lang=vostfr'],
    ['EP3-vf', MOVIEZ + '/serie/100757/1/3?lang=vf'],
  ]) {
    console.log(`\n===== ${tag}`);
    const p = await get(url);
    console.log(' page', p.status, p.text.length);
    const m = p.text.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
    if (!m) { console.log(' no P2'); continue; }
    let p2 = null; try { p2 = JSON.parse(m[1]); } catch (e) { console.log(' P2 parse err', e.message); }
    console.log(' P2 keys', p2 && Object.keys(p2), '| t', p2 && String(p2.t).slice(0, 30), '| lang', p2 && p2.lang);
    console.log(' P2', JSON.stringify(p2).slice(0, 600));
    if (!p2 || !p2.t) continue;
    const s = await fetch(MOVIEZ + '/api/v2/stream', { method: 'POST', headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/json', Referer: url, Origin: MOVIEZ }, body: JSON.stringify({ t: p2.t }) });
    const st = await s.text();
    console.log(' stream', s.status, st.slice(0, 400));
    let j = null; try { j = JSON.parse(st); } catch (_) {}
    if (j && j.hls) {
      const h = await get(j.hls, { Accept: 'application/vnd.apple.mpegurl,*/*' });
      console.log(' hls', h.status, h.text.slice(0, 120).replace(/\n/g, ' | '));
    }
  }
})();
