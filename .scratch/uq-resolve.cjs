const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const UQLOAD = 'https://uqload.vc';
function unpackDeanEdwards(html) {
  try {
    const text = String(html == null ? '' : html);
    const m = text.match(/\}\('([\s\S]{200,}?)',(\d+),(\d+),'/);
    if (!m) return '';
    const start = text.indexOf(m[0]) + m[0].length;
    const tail = text.slice(start, start + 200000);
    const e = tail.match(/^([\s\S]{100,}?)'\.split\('\|'\)/);
    if (!e) return '';
    let enc = m[1];
    const radix = parseInt(m[2], 10);
    let count = parseInt(m[3], 10);
    const dict = e[1].split('|');
    if (!radix || radix < 2 || radix > 36) return '';
    if (!count || count > 2000 || dict.length < count || dict.length > 5000) return '';
    if (enc.length > 500000) return '';
    while (count-- > 0) {
      if (dict[count]) {
        const re = new RegExp('\b' + count.toString(radix) + '\b', 'g');
        enc = enc.replace(re, (v => () => v)(dict[count]));
      }
      if (enc.length > 1000000) return '';
    }
    return enc;
  } catch (_) { return ''; }
}
function firstMediaUrl(text) {
  const s = String(text == null ? '' : text).split(String.fromCharCode(92) + '/').join('/').replace(/&amp;/gi, '&');
  const candidates = [];
  let m;
  let re = /(?:file|src|url)\s*:\s*["'](https?:\/\/[^"']+?\.(?:m3u8|mp4)(?:\?[^"']*)?)["']/gi;
  while ((m = re.exec(s))) candidates.push(m[1]);
  if (!candidates.length) {
    re = /["'](https?:\/\/[^"']+?\.(?:m3u8|mp4)(?:\?[^"']*)?)["']/gi;
    while ((m = re.exec(s))) candidates.push(m[1]);
  }
  return candidates;
}
async function get(url, headers) {
  const r = await fetch(url, { headers: Object.assign({ 'User-Agent': UA, Referer: UQLOAD + '/' }, headers || {}), redirect: 'follow' });
  const b = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get('content-type') || '', text: b.toString('utf8'), len: b.length, url: r.url };
}
function parseMaster(text, base) {
  const lines = text.split(/\r?\n/).map(s => s.trim());
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^#EXT-X-STREAM-INF:/i.test(lines[i])) continue;
    const res = (lines[i].match(/RESOLUTION=(\d+)x(\d+)/i) || []);
    let uri = '';
    for (let k = i + 1; k < lines.length; k++) if (lines[k] && lines[k][0] !== '#') { uri = lines[k]; break; }
    if (uri) out.push({ h: Number(res[2] || 0), bw: Number((lines[i].match(/BANDWIDTH=(\d+)/) || [])[1] || 0), url: new URL(uri, base).href });
  }
  return out;
}
(async () => {
  for (const [tag, id] of [['EP1', '9b72wuyxhhru'], ['EP2', 'h1yvntdqs4jk'], ['EP3', 'qwgcrpxi2x5l']]) {
    console.log(`\n===== ${tag} ${id}`);
    const page = await get(`${UQLOAD}/${id}.html`, { Accept: 'text/html,application/xhtml+xml', Referer: 'https://cineregal.onl/' });
    console.log(' page', page.status, page.len, 'title ok');
    const decoded = unpackDeanEdwards(page.text);
    console.log(' unpacked', decoded.length);
    const urls = firstMediaUrl(decoded || page.text);
    console.log(' urls', urls.slice(0, 4).map(u => u.slice(0, 160)));
    for (const u of urls.slice(0, 2)) {
      if (!/\.m3u8/i.test(u)) { console.log('  MP4', u.slice(0, 200)); continue; }
      const m = await get(u, { Accept: 'application/vnd.apple.mpegurl,*/*', Referer: `${UQLOAD}/${id}.html` });
      const t = m.text.replace(/^\uFEFF/, '').replace(/^\s+/, '');
      console.log(`  master ${m.status} ${m.type} ${m.len}b exthls=${t.startsWith('#EXTM3U')}`);
      const v = parseMaster(t, u);
      console.log('  variants', v.map(x => x.h || 'auto').join(','));
      const pick = v.sort((a, b) => b.h - a.h)[0];
      const media = pick ? pick.url : u;
      const pl = await get(media, { Referer: u });
      const pt = pl.text.replace(/^\uFEFF/, '').replace(/^\s+/, '');
      const seg = pt.split(/\r?\n/).map(s => s.trim()).find(s => s && s[0] !== '#');
      console.log(`  playlist ${pl.status} ${pl.type} ${pl.len}b endlist=${pt.includes('#EXT-X-ENDLIST')} map=${pt.includes('#EXT-X-MAP')} segs=${(pt.match(/#EXTINF/g) || []).length}`);
      if (seg) {
        const su = new URL(seg, media).href;
        const sg = await get(su, { Range: 'bytes=0-4095', Referer: media });
        const ts = sg.len >= 377 && sg.text.charCodeAt(0) === 0x47;
        const iso = ['ftyp', 'styp', 'moof'].includes(sg.text.slice(4, 8));
        console.log(`  seg ${sg.status} ${sg.type} ${sg.len}b ts=${ts} iso=${iso}`);
      }
    }
  }
})();
