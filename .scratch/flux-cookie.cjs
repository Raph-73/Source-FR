const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const FLUX = 'https://fluxora.sbs';
let jar = {};

function cookieHeader() {
  return Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ');
}
function absorb(res) {
  const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const line of sc) {
    const m = line.match(/^([^=]+)=([^;]*)/);
    if (m) jar[m[1]] = m[2];
  }
  if (sc.length) console.log('  set-cookie:', sc.map(s => s.split(';')[0]));
}

async function req(url, headers, method, body) {
  const h = Object.assign({ 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', Referer: FLUX + '/embed/zenix' }, headers || {});
  if (Object.keys(jar).length) h.Cookie = cookieHeader();
  const r = await fetch(url, { method: method || 'GET', headers: h, body, redirect: 'follow' });
  absorb(r);
  const t = await r.text();
  return { status: r.status, text: t, headers: Object.fromEntries(r.headers) };
}

(async () => {
  const embed = FLUX + '/embed/zenix?tmdb=100757&type=tv&lang=vf&season=1&episode=1';
  const page = await req(embed, { Accept: 'text/html,application/xhtml+xml' });
  console.log('page', page.status, page.text.length);
  const sid = (page.text.match(/const SID = "([A-Za-z0-9]+)"/) || [])[1];
  const csrf = (page.text.match(/name="csrf-token"[^>]*content="([^"]*)"/) || [])[1];
  console.log('sid', sid, 'csrf', JSON.stringify(csrf), 'jar', jar);
  const warm = await req(FLUX + '/api/embed-player/warm?tmdb=100757&type=tv&season=1&episode=1');
  console.log('warm', warm.status, warm.text.slice(0, 100), 'jar', jar);
  await new Promise(r => setTimeout(r, 1500));
  for (const [tag, extra] of [
    ['plain', {}],
    ['with-csrf', { 'X-CSRF-TOKEN': csrf || '', Origin: FLUX }],
    ['xrw', { 'X-Requested-With': 'XMLHttpRequest' }],
  ]) {
    const r = await req(FLUX + '/api/embed-player/play?reader_source=s2', Object.assign({ Accept: 'application/json', 'Content-Type': 'application/json' }, extra), 'POST', JSON.stringify({ sid, lang: 'vf', embed_mobile: 0, source: 's2' }));
    console.log(tag, r.status, r.text.slice(0, 200));
  }
})();
