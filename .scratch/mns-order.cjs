const HOST = 'https://www.mugiwara-no-streaming.com';
const H = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9',
  'Content-Type': 'application/json',
  'Referer': HOST + '/catalogue',
  'Origin': HOST
};
const base = {
  filteredTypes: [], filteredCategories: [], filteredThemes: [], filteredLang: [],
  filteredAvailability: [], filteredStudios: [], filteredOrigines: [],
  onlyFavourite: false, onlyToWatchLater: false, input: '', status: '',
  favourites: [], toWatchLater: []
};

(async () => {
  for (const orderBy of ['note', 'alpha', 'recent', 'nouveaute', 'new', 'latest', 'date', 'ajout', 'added', 'popularite', 'popular', 'diffusion', 'maj']) {
    try {
      const r = await fetch(HOST + '/api/catalogue-filters', {
        method: 'POST', headers: H, body: JSON.stringify({ ...base, orderBy })
      });
      const txt = await r.text();
      let j = null;
      try { j = JSON.parse(txt); } catch (_) { /* ignore */ }
      const first = j && j.animes ? j.animes.slice(0, 3).map((a) => a.anime) : [];
      console.log(orderBy.padEnd(10), r.status, j ? j.animes.length : txt.slice(0, 40), JSON.stringify(first));
    } catch (e) {
      console.log(orderBy, 'ERR', e.message);
    }
    await new Promise((res) => setTimeout(res, 1600));
  }
})();
