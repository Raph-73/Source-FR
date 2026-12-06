const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const jar = {};

function cookies() { return Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '); }
function absorb(r) {
  const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
  for (const line of sc) {
    const m = line.match(/^([^=]+)=([^;]*)/);
    if (m) jar[m[1]] = m[2];
  }
  return sc;
}

async function get(url, headers) {
  const h = Object.assign({ 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,application/vnd.apple.mpegurl,*/*', 'Accept-Language': 'fr-FR,fr;q=0.9' }, headers || {});
  if (Object.keys(jar).length) h.Cookie = cookies();
  const r = await fetch(url, { headers: h, redirect: 'follow' });
  const sc = absorb(r);
  return { status: r.status, text: await r.text(), setCookie: sc, url: r.url };
}

(async () => {
  const pageUrl = 'https://vidzy.org/serie/100757/1/1/vf';
  const page = await get(pageUrl, { Referer: 'https://cineregal.onl/' });
  console.log('vidzy.org', page.status, page.text.length, 'cookies', page.setCookie);
  const embed = page.text.match(/https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html/)[0];
  const emb = await get(embed, { Referer: 'https://vidzy.org/' });
  console.log('embed', emb.status, emb.text.length, 'cookies', emb.setCookie);
  const src = (emb.text.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
  console.log('src', src && src.slice(0, 120));
  console.log('jar now', jar);
  if (!src) return;
  for (const [tag, extra] of [
    ['with-cookies', { Referer: embed, Origin: 'https://vidzy.cc' }],
    ['no-referer', {}],
  ]) {
    const m = await get(src, extra);
    console.log(`\n[${tag}] ${m.status} ${m.text.length}b`);
    console.log(m.text.slice(0, 240).replace(/\n/g, ' | '));
  }
})();
