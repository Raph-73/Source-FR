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
(async () => {
  const res = await fetch('https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison1', { headers });
  const o = JSON.parse(jsonAfter(flightText(await res.text()), '"animeServer":'));
  const s = o.options.saisons.find((x) => String(x.id) === '1');
  for (const key of Object.keys(s.lang)) {
    console.log('==', key);
    for (const row of s.lang[key]) {
      const u = row[0];
      console.log('  ', u);
      try {
        const e = await fetch(u, { headers });
        const html = await e.text();
        const m = html.match(/(?:file|src|url)\s*[:=]\s*['"]([^'"]+)['"]/gi);
        console.log('     embed', e.status, html.length, m ? m.filter((x) => /m3u8/.test(x)).slice(0, 2) : 'no file');
      } catch (e) { console.log('     ERR', e.message); }
    }
  }
})();
