const HOST = 'https://www.mugiwara-no-streaming.com';
const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9',
  'Referer': HOST + '/catalogue'
};

function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) {
    try { out += JSON.parse(m[1]); } catch (_) { /* ignore */ }
  }
  return out;
}

function extractJsonAfter(text, marker) {
  const i = text.indexOf(marker);
  if (i < 0) return null;
  const start = text.indexOf('{', i + marker.length);
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return text.slice(start, k + 1); }
  }
  return null;
}

async function search(input) {
  const r = await fetch(HOST + '/api/catalogue-filters', {
    method: 'POST',
    headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderBy: 'alpha', filteredTypes: [], filteredCategories: [], filteredThemes: [],
      filteredLang: [], filteredAvailability: [], filteredStudios: [], filteredOrigines: [],
      onlyFavourite: false, onlyToWatchLater: false, input, status: '', favourites: [], toWatchLater: []
    })
  });
  return { status: r.status, json: await r.json() };
}

async function seasonPage(slug, season) {
  const r = await fetch(HOST + '/catalogue/' + slug + '/episodes/saison' + season, { headers: H });
  const html = await r.text();
  const raw = extractJsonAfter(flightText(html), '"animeServer":');
  return { status: r.status, size: html.length, data: raw ? JSON.parse(raw) : null };
}

(async () => {
  for (const q of process.argv.slice(2)) {
    try {
      const s = await search(q);
      const first = (s.json.animes || [])[0];
      console.log('==', q, s.status, '->', first ? first.slug + ' / ' + first.anime + ' / ' + first.wallpaper : 'none');
      if (!first) continue;
      const p = await seasonPage(first.slug, 1);
      if (!p.data) { console.log('  no animeServer', p.status, p.size); continue; }
      const s1 = (p.data.options.saisons || [])[0];
      const langs = Object.keys(s1.lang || {});
      const hosts = Object.fromEntries(langs.map((l) => [l, s1.lang[l].map((row) => {
        try { return new URL(row[0]).hostname; } catch (_) { return '?'; }
      })]));
      console.log('  seasons', p.data.options.saisons.map((x) => x.id + ':' + (x.episodesCount || '?')).join(','),
        '| hosts', JSON.stringify(hosts), '| names', (p.data.options.EPISODES_OPTIONS.names || []).filter(Boolean).length);
    } catch (e) {
      console.log('==', q, 'ERR', e.message);
    }
  }
})();
