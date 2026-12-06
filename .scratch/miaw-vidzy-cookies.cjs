const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
const jar = new Map();
function cookieHeader(host) { const out = []; for (const [k, v] of jar) if (host.endsWith(k)) out.push(v); return out.join('; '); }
function absorb(host, setCookie) {
  if (!setCookie) return;
  for (const line of [].concat(setCookie)) {
    const first = String(line).split(';')[0];
    const i = first.indexOf('=');
    if (i > 0) jar.set(first.slice(0, i).trim(), first.slice(i + 1).trim());
  }
}
async function get(url, headers) {
  const host = new URL(url).hostname;
  const h = { ...headers };
  const c = cookieHeader(host);
  if (c && !h.Cookie) h.Cookie = c;
  const r = await fetch(url, { headers: h, redirect: 'manual' });
  absorb(host, r.headers.getSetCookie ? r.headers.getSetCookie() : r.headers.get('set-cookie'));
  return r;
}
(async () => {
  const page = await get('https://vidzy.org/serie/47663/1/1/vf', { 'User-Agent': UA, Accept: 'text/html' });
  const html = await page.text();
  console.log('page', page.status, html.length, [...jar.keys()]);
  const embed = (html.match(/(?:src|data-src)="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html)"/i) || [])[1];
  console.log('embed', embed);
  if (!embed) return;
  const emb = await get(embed, { 'User-Agent': UA, Referer: 'https://vidzy.org/' });
  const etext = await emb.text();
  console.log('emb', emb.status, etext.length, [...jar.keys()]);
  const src = (etext.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
  console.log('src', src);
  if (!src) return;
  const m = await get(src, { 'User-Agent': UA, Referer: embed, Accept: 'application/vnd.apple.mpegurl,*/*' });
  const mt = await m.text();
  console.log('master', m.status, mt.length, mt.slice(0, 200).replace(/\r?\n/g, ' | '));
})();
