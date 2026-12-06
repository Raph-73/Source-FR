function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) { try { out += JSON.parse(m[1]); } catch (_) {} }
  return out;
}
function jsonAfter(t, mark) {
  const i = t.indexOf(mark); if (i < 0) return null;
  const s = t.indexOf('{', i + mark.length); if (s < 0) return null;
  let d = 0, st = false, es = false;
  for (let k = s; k < t.length; k++) {
    const c = t[k];
    if (st) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') st = false; continue; }
    if (c === '"') st = true; else if (c === '{') d++; else if (c === '}') { d--; if (d === 0) return t.slice(s, k + 1); }
  }
  return null;
}
const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8',
  'Referer': 'https://www.mugiwara-no-streaming.com/'
};
const titles = [['frieren', 1], ['jujutsu-kaisen', 1], ['hunter-x-hunter', 1], ['death-note', 1], ['vinland-saga', 1], ['lattaque-des-titans', 1], ['solo-leveling', 1], ['dandadan', 1]];
(async () => {
  for (const [slug, n] of titles) {
    try {
      const res = await fetch('https://www.mugiwara-no-streaming.com/catalogue/' + slug + '/episodes/saison' + n, { headers });
      const o = jsonAfter(flightText(await res.text()), '"animeServer":');
      if (!o) { console.log(slug, 'no payload', res.status); continue; }
      const s = JSON.parse(o).options.saisons.find((x) => String(x.id) === String(n));
      console.log(slug, 's' + n, s ? Object.keys(s.lang || {}).join(',') : 'no season');
    } catch (e) { console.log(slug, 'ERR', e.message); }
  }
})();
