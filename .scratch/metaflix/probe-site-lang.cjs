const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': 'https://metaflix.app/' };

(async () => {
  const html = await (await fetch('https://metaflix.app/', { headers: { 'User-Agent': UA } })).text();
  const m = html.match(/\/assets\/[^"]+\.js[^"]*/);
  const js = await (await fetch('https://metaflix.app' + m[0], { headers: { 'User-Agent': UA } })).text();
  for (const term of ['audioTracks', 'Français', 'Anglais', 'VOSTFR', 'VOST', 'VO ', 'langues', 'Langue', 'doublage', 'sous-titres', 'Sous-titres', 'vf1', 'zen_mixed_audio', 'languages']) {
    let idx = -1, n = 0;
    while ((idx = js.indexOf(term, idx + 1)) !== -1 && n < 4) {
      n++;
      console.log('[' + term + ']', js.slice(Math.max(0, idx - 100), Math.min(js.length, idx + 160)).replace(/\s+/g, ' '));
    }
  }

  // Subtitle + audio-track endpoints for Breaking Bad S1E1.
  const d = await (await fetch('https://metaflix.app/api/stream/tv/1396/direct?season=1&episode=1', { headers: H })).json();
  const url = String(d.url || '');
  const subsUrl = 'https://metaflix.app' + url.replace(/\.m3u8$/, '/subtitles');
  const audioUrl = 'https://metaflix.app' + url.replace(/\.m3u8$/, '/audio');
  for (const u of [subsUrl, audioUrl]) {
    const r = await fetch(u, { headers: H });
    const t = await r.text();
    console.log('---', u.slice(-40), r.status, t.slice(0, 700));
  }
})().catch((e) => { console.error('PROBE FAIL', e); process.exitCode = 1; });
