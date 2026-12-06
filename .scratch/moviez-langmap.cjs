const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const MOVIEZ = 'https://api.moviez.ac';

async function get(url, headers) {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': UA, Referer: MOVIEZ + '/', Accept: 'text/html,application/json' }, headers || {}), redirect: 'follow' });
  return { status: r.status, text: await r.text() };
}

(async () => {
  for (const lang of ['vf', 'vff', 'fr', 'french', 'multi', 'vostfr', 'vo']) {
    const url = MOVIEZ + '/serie/100757/1/1?lang=' + lang;
    try {
      const p = await get(url);
      const m = p.text.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
      let p2 = null; try { p2 = m && JSON.parse(m[1]); } catch (_) {}
      if (!p2 || !p2.t) { console.log(lang.padEnd(7), p.status, 'no P2', p.text.length); continue; }
      const s = await fetch(MOVIEZ + '/api/v2/stream', { method: 'POST', headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/json', Referer: url, Origin: MOVIEZ }, body: JSON.stringify({ t: p2.t }) });
      const st = await s.text();
      let j = null; try { j = JSON.parse(st); } catch (_) {}
      let hls = j && j.hls ? j.hls : '';
      let head = '';
      if (hls) {
        const h = await get(hls, { Accept: 'application/vnd.apple.mpegurl,*/*' });
        head = h.status + ' ' + h.text.slice(0, 40).replace(/\n/g, ' ');
      }
      console.log(lang.padEnd(7), 'P2lang=' + String(p2.lang).padEnd(8), s.status, j ? 'dur=' + j.duration : st.slice(0, 40), hls ? hls.slice(0, 55) : '', head);
    } catch (e) { console.log(lang, 'ERR', e.message); }
  }
})();
