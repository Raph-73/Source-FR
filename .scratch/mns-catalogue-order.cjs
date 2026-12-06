const https = require('node:https');

function post(url, body) {
  const data = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = https.request(url, {
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Referer': 'https://www.mugiwara-no-streaming.com/'
      }
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(data);
  });
}

function body(order) {
  return {
    orderBy: order, filteredTypes: [], filteredCategories: [], filteredThemes: [], filteredLang: [],
    filteredAvailability: [], filteredStudios: [], filteredOrigines: [], onlyFavourite: false,
    onlyToWatchLater: false, input: '', status: '', favourites: [], toWatchLater: []
  };
}

(async () => {
  const r = await post('https://www.mugiwara-no-streaming.com/api/catalogue-filters', body('note'));
  const j = JSON.parse(r.text);
  const animes = j.animes || [];
  console.log('count', animes.length, 'keys', Object.keys(animes[0] || {}).join(','));
  for (let i = 0; i < Math.min(24, animes.length); i++) {
    const a = animes[i];
    console.log(i, a.slug, '|', a.anime, '| note=' + a.note, '| wallpaper=' + a.wallpaper, '| affiche=' + a.affiche);
  }
  console.log('--- wanted ---');
  for (const s of ['les-carnets-de-lapothicaire', 'bleach', 'the-ramparts-of-ice', 'bocchi-the-rock', 'journal-with-witch']) {
    const idx = animes.findIndex((a) => a.slug === s);
    console.log(s, 'index=' + idx, idx >= 0 ? JSON.stringify({ wallpaper: animes[idx].wallpaper, affiche: animes[idx].affiche, note: animes[idx].note }) : '');
  }
})().catch((e) => { console.error(e); process.exit(1); });
