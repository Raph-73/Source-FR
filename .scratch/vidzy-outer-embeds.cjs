const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'fr-FR,fr;q=0.9' };
async function get(url, extra) {
  const r = await fetch(url, { headers: Object.assign({}, H, extra || {}) });
  return { status: r.status, text: await r.text() };
}
(async () => {
  for (const ep of [1, 2, 3]) {
    console.log(`\n===== EP${ep}`);
    const page = await get(`https://vidzy.org/serie/100757/1/${ep}/vf`, { 'Referer': 'https://cineregal.onl/' });
    console.log('page', page.status, page.text.length + 'B');
    const iframe = page.text.match(/https?:\/\/[^"' ]*vidzy[^"' ]*\/embed-[A-Za-z0-9]+\.html/i);
    console.log('embed:', iframe ? iframe[0] : 'NOT FOUND');
    if (!iframe) { console.log(' snippet:', page.text.slice(0, 300).replace(/\n/g, ' ')); continue; }
    const emb = await get(iframe[0], { 'Referer': 'https://vidzy.org/' });
    console.log('embed page', emb.status, emb.text.length + 'B');
    const srcs = [...emb.text.matchAll(/["']?src["']?\s*[:=]\s*["']([^"']+)["']/gi)].map(m => m[1]).filter(u => /\.m3u8|\.mp4/i.test(u));
    console.log('sources:', srcs.length);
    for (const s of srcs.slice(0, 4)) console.log('  ', s.slice(0, 170));
    const all = emb.text.match(/https:\/\/[^"'\ ]+\.m3u8[^"'\ ]*/gi) || [];
    console.log('all m3u8 refs:', [...new Set(all)].map(u => u.slice(0, 120)).join('\n   '));
  }
})();
