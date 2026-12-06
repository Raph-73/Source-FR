const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Referer': 'https://api.moviez.ac/' };
async function probe(url) {
  const t0 = Date.now();
  const r = await fetch(url, { headers: H });
  const buf = Buffer.from(await r.arrayBuffer());
  console.log(` ${r.status} ${buf.length}B ${Date.now() - t0}ms ${r.headers.get('content-type')}`);
  return { status: r.status, text: buf.toString('utf8') };
}
(async () => {
  const cases = [
    ['EP1', 'https://strm7.uqload.vc/hls2/04/04637/9b72wuyxhhru_n/master.m3u8?t=UlSnfRg7gB-epcoOmRmBW9NmphhVRie1Fq6Cs17pACU&s=1794395926&e=14400&v=&i=0.0&sp=0'],
    ['EP2', 'https://strm7.uqload.vc/hls2/04/04637/h1yvntdqs4jk_n/master.m3u8?t=jdOm7pR2-HDX5xfkX9ReWBt3c-Welet2wCYyooqCFsU&s=1794397419&e=14400&v=&i=0.0&sp=0'],
    ['EP3', 'https://strm9.uqload.vc/hls2/01/04637/qwgcrpxi2x5l_n/master.m3u8?t=LBN6XWsx2GhxTz6wYcjDrMKavvRo3VbFHqsn0Pw96Hg&s=1794397214&e=14400&v=&i=0.0&sp=0']
  ];
  for (const [tag, url] of cases) {
    console.log('\n' + tag);
    try {
      const m = await probe(url);
      console.log('  head:', m.text.slice(0, 400).replace(/\n/g, ' | '));
      const lines = m.text.split(/\r?\n/);
      const variants = [];
      for (let i = 0; i < lines.length; i++) {
        if (/^#EXT-X-STREAM-INF/i.test(lines[i])) {
          const bw = (lines[i].match(/BANDWIDTH=(\d+)/) || [])[1];
          const res = (lines[i].match(/RESOLUTION=([0-9x]+)/) || [])[1];
          const next = (lines[i + 1] || '').trim();
          if (next) variants.push({ bw, res, url: new URL(next, url).toString() });
        }
      }
      console.log('  variants:', variants.length);
      for (const v of variants.slice(0, 5)) {
        console.log('   ', v.res, v.bw, v.url.slice(0, 100));
        try {
          const p = await probe(v.url);
          console.log('      media head:', p.text.slice(0, 80).replace(/\n/g, ' | '));
        } catch (e) { console.log('      ERR', String(e.message).slice(0, 80)); }
      }
    } catch (e) { console.log('  FAILED', String(e.message).slice(0, 100)); }
  }
})();
