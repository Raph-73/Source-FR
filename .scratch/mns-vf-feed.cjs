const https = require('node:https');

function get(url, headers) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: headers || {} }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    }).on('error', reject);
  });
}

const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Referer': 'https://www.mugiwara-no-streaming.com/'
};

function flightText(html) {
  let out = '';
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m;
  while ((m = re.exec(html)) !== null) { try { out += JSON.parse(m[1]); } catch (_) {} }
  return out;
}

function jsonAfter(text, marker) {
  const i = text.indexOf(marker);
  if (i < 0) return null;
  const start = text.indexOf('{', i + marker.length);
  let depth = 0, inStr = false, esc = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return text.slice(start, k + 1); }
  }
  return null;
}

(async () => {
  const page = await get('https://www.mugiwara-no-streaming.com/catalogue/les-carnets-de-lapothicaire/episodes/saison3', H);
  const a = JSON.parse(jsonAfter(flightText(page.text), '"animeServer":'));
  const lecture = a.options.EPISODES_OPTIONS.lecture;
  const season = (a.options.saisons || []).find((s) => String(s.id) === '3');
  console.log('lecture=', lecture, 'keys=', Object.keys(season).join(','));
  console.log('langToShow=', JSON.stringify(season.langToShow));
  for (const lang of ['vostfr', 'vf', 'vf1', 'vf2']) {
    const prefix = 't=' + encodeURIComponent(lecture) + '&saison=3&lang=' + lang;
    const v = await get('https://www.mugiwara-no-streaming.com/api/episodes-script/version?' + prefix, H);
    let filever = '';
    try { const o=JSON.parse(v.text);filever=(o&&o.filever)||(o&&o.data&&o.data.filever)||''; } catch (_) {}
    if (!filever) { console.log(lang, 'no filever', v.status, String(v.text).slice(0, 120)); continue; }
    const js = await get('https://www.mugiwara-no-streaming.com/api/episodes-script?' + prefix + '&filever=' + filever, H);
    const rows = [];
    const re = /var\s+eps\d+\s*=\s*(\[[^\]]*\])/g;
    let m;
    while ((m = re.exec(js.text)) !== null) { try { rows.push(JSON.parse(m[1])); } catch (_) {} }
    console.log(lang, 'filever=' + filever, 'rows=' + rows.length, 'lengths=' + rows.map((r) => r.length).join(','), 'first=' + String(rows[0] && rows[0][0]).slice(0, 70));
  }
})().catch((e) => { console.error(e); process.exit(1); });
