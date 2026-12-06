const path = require('path');
const { makeFetchv2, makeCookieJar } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const fetchv2 = makeFetchv2(makeCookieJar());
const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  'Accept': 'application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9',
  'Content-Type': 'application/json',
  'Referer': 'https://www.mugiwara-no-streaming.com/catalogue',
  'Origin': 'https://www.mugiwara-no-streaming.com'
};

(async () => {
  const body = {
    orderBy: 'alpha', filteredTypes: [], filteredCategories: [], filteredThemes: [],
    filteredLang: [], filteredAvailability: [], filteredStudios: [], filteredOrigines: [],
    onlyFavourite: false, onlyToWatchLater: false, input: process.argv[2] || 'one piece',
    status: '', favourites: [], toWatchLater: []
  };
  const r = await fetchv2('https://www.mugiwara-no-streaming.com/api/catalogue-filters', H, 'POST', JSON.stringify(body), { timeoutMs: 15000 });
  const j = await r.json();
  for (const a of j.animes) console.log(a.slug, '|', a.anime, '|', JSON.stringify(a.disponibles), '|', a.wallpaper);
})().catch((e) => console.error('ERR', e));
