const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const base = 'https://strm7.uqload.vc/hls2/04/04637/9b72wuyxhhru_n';
const qs = '?t=UlSnfRg7gB-epcoOmRmBW9NmphhVRie1Fq6Cs17pACU&s=1794395926&e=14400&v=&i=0.0&sp=0';
(async () => {
  for (const h of [
    { 'User-Agent': UA, 'Referer': 'https://cineregal.onl/' },
    { 'User-Agent': UA, 'Referer': 'https://cineregal.onl' },
    { 'User-Agent': UA, 'Referer': 'https://www.cineregal.onl/' }
  ]) {
    const r = await fetch(base + '/master.m3u8' + qs, { headers: h });
    const t = await r.text();
    console.log('\nreferer', h.Referer, r.status, t.length);
    console.log(t);
    const lines = t.split(/\r?\n/);
    const v = (lines[1] || '').trim();
    if (v) {
      const vu = new URL(v, base + '/master.m3u8' + qs).toString();
      const r2 = await fetch(vu, { headers: h });
      const t2 = await r2.text();
      console.log('variant', r2.status, t2.length, vu.slice(0, 120));
      console.log(t2.slice(0, 400).replace(/\n/g, ' | '));
    }
  }
})();
