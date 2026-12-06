const FLUX = 'https://fluxora.sbs';
const CHROME = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
  'sec-ch-ua': '"Chromium";v="137", "Not/A)Brand";v="24", "Google Chrome";v="137"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'cross-site',
  'Sec-Fetch-User': '?1',
  'Upgrade-Insecure-Requests': '1'
};

async function get(url, headers, method, body) {
  const r = await fetch(url, { method: method || 'GET', headers: Object.assign({}, CHROME, headers || {}), body, redirect: 'follow' });
  return { status: r.status, text: await r.text(), headers: Object.fromEntries(r.headers) };
}

(async () => {
  const embed = FLUX + '/embed/zenix?tmdb=100757&type=tv&lang=vf&season=1&episode=1';
  const page = await get(embed, { Referer: 'https://cineregal.onl/' });
  const sid = (page.text.match(/const SID = "([A-Za-z0-9]+)"/) || [])[1];
  const csrf = (page.text.match(/name="csrf-token"[^>]*content="([^"]*)"/) || [])[1];
  console.log('page', page.status, page.text.length, 'sid', sid, 'csrf', JSON.stringify(csrf));
  console.log('set-cookie', page.headers['set-cookie']);
  const warm = await get(FLUX + '/api/embed-player/warm?tmdb=100757&type=tv&season=1&episode=1', { Accept: 'application/json', 'Sec-Fetch-Dest': 'empty', 'Sec-Fetch-Mode': 'cors', Referer: embed });
  console.log('warm', warm.status, warm.text.slice(0, 80));
  await new Promise(r => setTimeout(r, 2000));
  const body = JSON.stringify({ sid, lang: 'vf', embed_mobile: 0, source: 's2' });
  const variants = [
    ['browser', { 'Content-Type': 'application/json', Accept: 'application/json', 'Sec-Fetch-Dest': 'empty', 'Sec-Fetch-Mode': 'cors', Referer: embed, Origin: FLUX, 'X-CSRF-TOKEN': csrf || '' }],
    ['site-ref', { 'Content-Type': 'application/json', Accept: 'application/json', Referer: 'https://cineregal.onl/', Origin: FLUX, 'X-CSRF-TOKEN': csrf || '' }],
    ['xrw', { 'Content-Type': 'application/json', Accept: 'application/json', Referer: embed, 'X-Requested-With': 'XMLHttpRequest' }],
  ];
  for (const [tag, h] of variants) {
    const r = await get(FLUX + '/api/embed-player/play?reader_source=s2', h, 'POST', body);
    console.log(tag, r.status, r.text.slice(0, 160));
  }
})();
