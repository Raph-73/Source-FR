const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
async function probe(id) {
  const url = `https://uqload.vc/${id}.html`;
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml', 'Referer': 'https://cineregal.onl/' }, redirect: 'follow' });
  const t = await r.text();
  console.log(`\n== ${id} ${r.status} ${r.headers.get('content-type')} ${t.length}b final=${r.url}`);
  const m3u8 = [...new Set(t.match(/https?:[^"'\\s<>]+\.m3u8[^"'\\s<>]*/g) || [])];
  const mp4 = [...new Set(t.match(/https?:[^"'\\s<>]+\.mp4[^"'\\s<>]*/g) || [])];
  console.log(' m3u8:', m3u8.slice(0, 3));
  console.log(' mp4:', mp4.slice(0, 2));
  const title = (t.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  console.log(' title:', title && title.trim().slice(0, 120));
  const i = t.indexOf('eval(function(p,a,c,k,e,d)');
  if (i >= 0) console.log(' packed js at', i, t.slice(i, i + 160));
  else {
    const s = t.search(/sources|file:|videoUrl|m3u8/);
    if (s >= 0) console.log(' hint:', t.slice(Math.max(0, s - 120), s + 300).replace(/\s+/g, ' '));
  }
  return { status: r.status, text: t };
}
(async () => {
  for (const id of ['9b72wuyxhhru', 'h1yvntdqs4jk', 'qwgcrpxi2x5l', 'znvykza1i97j']) await probe(id);
})();
