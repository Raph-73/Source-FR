const path = require('node:path');
const { loadModule, call } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/local_runtime.cjs'));
const { probe } = require(path.resolve('Synthetiq-Module-Making-Kit/tools/media_probe.cjs'));
(async () => {
  const ff = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
  const UNI = { 'User-Agent': ff, Accept: '*/*', 'Accept-Encoding': 'identity' };
  // blink with Firefox UA, no referer
  const w = await fetch('https://miaw.tv/api/watch/series/47663?season=1&episode=1', { headers: { 'User-Agent': ff, Accept: 'application/json' } });
  const j = await w.json();
  const blink = j.data.players.find(p => p.entryId === 'blink:vf');
  let cur = blink.src, final = null;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(cur, { headers: UNI, redirect: 'manual' });
    await r.arrayBuffer();
    const loc = r.headers.get('location');
    console.log('blink hop', i, r.status, loc ? 'redirect' : 'stop');
    if (r.status >= 300 && r.status < 400 && loc) { cur = new URL(loc, cur).href; continue; }
    final = cur; break;
  }
  console.log('blink final', final && final.slice(0, 100));
  if (final) { try { console.log('blink probe unified', await probe(final, UNI)); } catch (e) { console.log('blink probe FAIL', e.message); } }
  // moviez/uqload with Firefox UA no referer
  const mov = j.data.players.find(p => p.type === 'moviez');
  if (mov) {
    const r = await fetch(mov.src, { headers: { 'User-Agent': ff, Accept: 'text/html' } });
    const html = await r.text();
    const p2 = html.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
    console.log('moviez page', r.status, 'P2', !!p2);
    if (p2) {
      const s = await fetch('https://api.moviez.ac/api/v2/stream', { method: 'POST', headers: { 'User-Agent': ff, 'Content-Type': 'application/json', Referer: mov.src, Origin: 'https://api.moviez.ac' }, body: JSON.stringify({ t: JSON.parse(p2[1]).t }) });
      const sj = await s.json();
      console.log('moviez hls', s.status, sj.hls && sj.hls.slice(0, 80));
      if (sj.hls) {
        const m = await fetch(sj.hls, { headers: UNI });
        const mt = await m.text();
        console.log('master with unified', m.status, mt.length);
        if (mt.trim().startsWith('#EXTM3U')) {
          try { console.log('uqload probe unified', await probe(sj.hls, UNI)); } catch (e) { console.log('uqload probe FAIL', e.message); }
        }
      }
    }
  }
})();
