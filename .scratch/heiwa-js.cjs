const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
(async () => {
  for (const [tag, url] of [
    ['secours', 'https://heiwastream.fr/secours.js'],
    ['app', 'https://heiwastream.fr/assets/cf4m8fiy.js']
  ]) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://heiwastream.fr/' } });
    const t = await r.text();
    fs.writeFileSync(`.scratch/heiwa-${tag}.js`, t);
    console.log(`\n== ${tag} ${r.status} ${t.length}b`);
    for (const n of ['lecture/jeton', 'api/v1/play', 'visitor', 'X-Requested-With', 'sr=', 'vidzy-cle', 'jwt', 'fetch(', 'localStorage', 'sessionStorage', 'cookie']) {
      let i = -1, c = 0;
      while ((i = t.indexOf(n, i + 1)) >= 0 && c < 3) {
        console.log(`[${n} @${i}] ${t.slice(Math.max(0, i - 160), i + 260).replace(/\s+/g, ' ')}`);
        c++;
      }
    }
  }
})();
