const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const FLUX = 'https://fluxora.sbs';

async function get(url, headers) {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': UA, Accept: 'text/html,application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', Referer: 'https://cineregal.onl/' }, headers || {}), redirect: 'follow' });
  const t = await r.text();
  return { status: r.status, type: r.headers.get('content-type') || '', text: t, url: r.url };
}

(async () => {
  for (const [tag, embed] of [
    ['EP1', FLUX + '/embed/zenix?tmdb=100757&type=tv&lang=vf&season=1&episode=1'],
    ['EP2', FLUX + '/embed/zenix?tmdb=100757&type=tv&lang=vf&season=1&episode=2'],
    ['Film', FLUX + '/embed/zenix?tmdb=1101412&type=movie&lang=vf'],
  ]) {
    console.log(`\n===== ${tag} ${embed}`);
    const p = await get(embed);
    console.log(' page', p.status, p.text.length);
    fs.writeFileSync(`.scratch/flux-${tag}.html`, p.text);
    for (const needle of ['INITIAL_PLAY', 'INITIAL_SOURCE_CHOICES', 'encrypted-source', 'SID', 'stream_url', 'provider', 'sources']) {
      let i = -1, c = 0;
      while ((i = p.text.indexOf(needle, i + 1)) >= 0 && c < 2) {
        console.log(` [${needle} @${i}] ${p.text.slice(Math.max(0, i - 120), i + 300).replace(/\s+/g, ' ')}`);
        c++;
      }
    }
  }
})();
