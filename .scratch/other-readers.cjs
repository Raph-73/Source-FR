const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

async function get(url, headers) {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9' }, headers || {}), redirect: 'follow' });
  return { status: r.status, headers: Object.fromEntries(r.headers), text: await r.text(), url: r.url };
}

(async () => {
  const site = 'https://cineregal.onl';
  const cases = [
    ['cinesrc', 'https://cinesrc.st/embed/tv/100757?s=1&e=1', site + '/'],
    ['heiwa', 'https://heiwastream.fr/embed/tv/100757/s01e01?lang=vf&autoplay=1', site + '/'],
  ];
  for (const [tag, url, ref] of cases) {
    const r = await get(url, { Accept: 'text/html,application/xhtml+xml', Referer: ref });
    console.log(`\n===== ${tag} ${r.status} ${r.text.length}b final=${r.url}`);
    console.log('set-cookie:', r.headers['set-cookie']);
    fs.writeFileSync(`.scratch/${tag}-ep1.html`, r.text);
    const needles = ['m3u8', 'vidzy', 'uqload', 'stream', 'iframe', 'api/', '__NEXT_DATA__', 'tmdb', 'sources', 'token', 'visitor'];
    for (const n of needles) {
      const i = r.text.indexOf(n);
      if (i >= 0) console.log(`[${n} @${i}] ${r.text.slice(Math.max(0, i - 100), i + 240).replace(/\s+/g, ' ')}`);
    }
  }
})();
