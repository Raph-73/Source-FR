const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': 'https://metaflix.app/' };

(async () => {
  // 1. Site bundle: does the site expose a VF / VOSTFR choice?
  const page = await fetch('https://metaflix.app/', { headers: { 'User-Agent': UA } });
  const html = await page.text();
  const m = html.match(/\/assets\/[^"]+\.js[^"]*/);
  if (m) {
    const jsRes = await fetch('https://metaflix.app' + m[0], { headers: { 'User-Agent': UA } });
    const js = await jsRes.text();
    console.log('site js', jsRes.status, js.length);
    for (const re of [/VOSTFR/gi, /vostfr/gi, /\bVF\b/g, /sous[- ]?titre/gi, /subtitle/gi, /audio/gi, /langue/gi]) {
      const found = [...js.matchAll(re)].slice(0, 3);
      for (const f of found) {
        const a = Math.max(0, f.index - 70), b = Math.min(js.length, f.index + 110);
        console.log('  [' + f[0] + ']', js.slice(a, b).replace(/\s+/g, ' '));
      }
    }
  }

  // 2. HLS master: audio renditions and subtitle tracks.
  const d = await (await fetch('https://metaflix.app/api/stream/tv/1396/direct?season=1&episode=1', { headers: H })).json();
  console.log('direct', JSON.stringify(d).slice(0, 200));
  const rel = String(d.url || '');
  const tries = [rel.startsWith('http') ? rel : 'https://metaflix.app' + rel];
  for (const url of tries) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': '*/*' } });
    const t = await r.text();
    console.log('master', url.slice(0, 80), r.status, t.length);
    console.log(t.slice(0, 1200));
    const lines = t.split(/\r?\n/);
    const variant = lines.find((l) => l.trim() && !l.startsWith('#'));
    if (variant) {
      const base = url.slice(0, url.lastIndexOf('/') + 1);
      const vurl = variant.startsWith('http') ? variant : base + variant;
      const vr = await fetch(vurl, { headers: { 'User-Agent': UA, 'Accept': '*/*' } });
      const vt = await vr.text();
      console.log('variant', vr.status, vt.slice(0, 500));
      const subs = [...t.matchAll(/x-media[^\n]*/gi)].length;
      console.log('media lines', subs);
    }
  }
})().catch((e) => { console.error('PROBE FAIL', e); process.exitCode = 1; });
