const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const base = 'https://strm7.uqload.vc/hls2/04/04637/9b72wuyxhhru_n';
const qs = '?t=UlSnfRg7gB-epcoOmRmBW9NmphhVRie1Fq6Cs17pACU&s=1794395926&e=14400&v=&i=0.0&sp=0';
const paths = ['/master.m3u8', '/index-v1-a1.m3u8', '/index.m3u8', '/playlist.m3u8'];
const headerSets = [
  ['moviez-referer', { 'User-Agent': UA, 'Referer': 'https://api.moviez.ac/' }],
  ['page-referer', { 'User-Agent': UA, 'Referer': 'https://api.moviez.ac/serie/100757/1/1?lang=vf' }],
  ['site-referer', { 'User-Agent': UA, 'Referer': 'https://cineregal.onl/' }],
  ['no-referer', { 'User-Agent': UA }],
  ['browser-origin', { 'User-Agent': UA, 'Referer': 'https://api.moviez.ac/', 'Origin': 'https://api.moviez.ac' }]
];
(async () => {
  for (const p of paths) {
    for (const [tag, h] of headerSets) {
      try {
        const r = await fetch(base + p + qs, { headers: h });
        const t = await r.text();
        console.log(p.padEnd(20), tag.padEnd(15), r.status, t.length + 'B', t.slice(0, 60).replace(/\n/g, ' '));
      } catch (e) { console.log(p, tag, 'ERR', String(e.message).slice(0, 60)); }
    }
  }
})();
