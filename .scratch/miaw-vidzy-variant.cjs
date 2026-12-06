const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';
(async () => {
  const page = await fetch('https://vidzy.org/serie/47663/1/1/vf', { headers: { 'User-Agent': UA, Accept: 'text/html' } });
  const html = await page.text();
  const embed = (html.match(/(?:src|data-src)="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html)"/i) || [])[1];
  const emb = await fetch(embed, { headers: { 'User-Agent': UA, Referer: 'https://vidzy.org/' } });
  const etext = await emb.text();
  const src = (etext.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
  console.log('src', src && src.slice(0, 110));
  const H = { 'User-Agent': UA, Referer: embed, Accept: '*/*', 'Accept-Encoding': 'identity' };
  const m = await fetch(src, { headers: H });
  const mt = await m.text();
  console.log('master', m.status, mt.length);
  const variant = (mt.split(/\r?\n/).find(l => l && !l.startsWith('#')) || '');
  const vurl = new URL(variant, src).href;
  console.log('variant', vurl.slice(0, 110));
  for (const [name, headers] of [['plain', H], ['range', { ...H, Range: 'bytes=0-262143' }]]) {
    const r = await fetch(vurl, { headers });
    const t = await r.text();
    console.log(name, r.status, t.length, t.slice(0, 160).replace(/\r?\n/g, ' | '));
  }
})();
