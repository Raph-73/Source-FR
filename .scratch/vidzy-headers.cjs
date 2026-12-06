const fs = require('fs');
const BASE = 'https://u14.vidzy.org/hls2/06/00053/,ky8btnn1gi5h_n,.urlset/master.m3u8';
const QS = '?t=15kxrk3wVtIsNjJcpXeq0_T9omAj07zzGxlaAtKbJ-o&s=1794397660&e=14400&f=267738&i=0.0&sp=0&fr=ky8btnn1gi5h';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const sets = {
  minimal: {},
  ua: { 'User-Agent': UA },
  uaRef: { 'User-Agent': UA, Referer: 'https://vidzy.cc/embed-ky8btnn1gi5h.html' },
  br: { 'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate, br, zstd' },
  fetch: { 'User-Agent': UA, 'Sec-Fetch-Dest': 'empty', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Site': 'same-site', Referer: 'https://vidzy.cc/embed-ky8btnn1gi5h.html', Origin: 'https://vidzy.cc' },
  full: {
    'User-Agent': UA,
    Accept: '*/*',
    'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    Range: 'bytes=0-',
    'sec-ch-ua': '"Chromium";v="137", "Not/A)Brand";v="24", "Google Chrome";v="137"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'cross-site',
    Origin: 'https://vidzy.cc',
    Referer: 'https://vidzy.cc/',
    Priority: 'u=4, i'
  }
};

(async () => {
  for (const [tag, h] of Object.entries(sets)) {
    try {
      const r = await fetch(BASE + QS, { headers: h, redirect: 'follow' });
      const b = Buffer.from(await r.arrayBuffer());
      const t = b.toString('utf8');
      console.log(`${tag.padEnd(8)} ${r.status} ${b.length}b ${t.includes('864x488') ? 'REAL' : t.includes('854x480') ? 'decoy' : 'other'} ${r.headers.get('content-type')}`);
      if (t.includes('864x488')) fs.writeFileSync('.scratch/vidzy-real-master.m3u8', t);
    } catch (e) { console.log(tag, 'ERR', e.message); }
  }
})();
