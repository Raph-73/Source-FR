const { execSync } = require('child_process');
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
  for (const n of process.argv.slice(2)) {
    const res = await fetch('https://www.mugiwara-no-streaming.com/catalogue/one-piece/episodes/saison' + n, { headers });
    const html = await res.text();
    const o = JSON.parse(jsonAfter(flightText(html), '"animeServer":'));
    const s = o.options.saisons.find((x) => String(x.id) === String(n));
    console.log('saison' + n, 'status', res.status, 'keys', Object.keys(s.lang || {}).map((k) => k + ':' + s.lang[k].length + 'rows/' + (s.lang[k][0] || []).length + 'eps').join(', '));
    for (const [k, rows] of Object.entries(s.lang || {})) {
      console.log('  ', k, rows.map((r) => { try { return new URL(r[0]).hostname; } catch (_) { return '?'; } }).join(' | '));
    }
  }
})();
