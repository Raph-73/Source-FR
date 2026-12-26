/* ============================================================================
 * Mugiwara — Synthetiq Player (contract v4)
 * ----------------------------------------------------------------------------
 * Catalogue: the site's public JSON endpoints power search (GET /api/search?q=,
 * which replaced the old `input` field of /api/catalogue-filters) and the
 * discovery rows (POST /api/catalogue-filters). Title and season pages are Next.js
 * App Router pages whose data lives in the RSC flight payload, so details and
 * episode lists are read from the embedded "anime"/"animeServer" objects.
 * Playback: each season page lists, per language, host rows of per-episode
 * embed URLs. Airing seasons (Netflix/Crunchyroll simulcasts) publish those
 * rows through the site's public episodes-script feed instead. Films use the
 * FILM_OPTIONS rows exposed by /catalogue/<slug>/films/<film-slug>. The embed
 * (ansembed/voembed) publishes a signed HLS master whose variants are
 * validated here before being handed to the player.
 * ==========================================================================*/

(function () {
  'use strict';

  var SITE = 'https://www.mugiwara-no-streaming.com';
  var IMG = 'https://static.mugiwara-no-streaming.com';
  var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

  var HTML_HEADERS = {
    'User-Agent': UA,
    'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8',
    'Accept-Language': 'fr-FR,fr;q=0.9',
    'Referer': SITE + '/'
  };
  var JSON_HEADERS = {
    'User-Agent': UA,
    'Accept': 'application/json',
    'Accept-Language': 'fr-FR,fr;q=0.9',
    'Content-Type': 'application/json',
    'Referer': SITE + '/catalogue',
    'Origin': SITE
  };
  var STREAM_HEADERS = {
    'User-Agent': UA,
    'Referer': SITE + '/',
    'Accept': '*/*'
  };

  /* --------------------------------------------------------------- helpers */
  function now() { return Date.now(); }
  function left(deadline, cap) { return Math.max(700, Math.min(deadline - now(), cap || 10000)); }
  function merge(a, b) {
    var out = {}, k;
    for (k in a) if (Object.prototype.hasOwnProperty.call(a, k)) out[k] = a[k];
    for (k in b) if (Object.prototype.hasOwnProperty.call(b, k)) out[k] = b[k];
    return out;
  }
  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;|&apos;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function enc(v) { return encodeURIComponent(String(v == null ? '' : v)); }

  function resolveUrl(base, rel) {
    var v = String(rel == null ? '' : rel).trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    if (/^\/\//.test(v)) return 'https:' + v;
    var origin = String(base || '').match(/^https?:\/\/[^\/?#]+/i);
    var root = origin ? origin[0] : SITE;
    if (v.charAt(0) === '/') return root + v;
    var dir = String(base || '').replace(/[?#][\s\S]*$/, '').replace(/\/[^\/]*$/, '/');
    return dir + v;
  }

  function siteUrl(slug) { return SITE + '/catalogue/' + enc(slug); }
  function episodeUrl(slug, season, episode) {
    return siteUrl(slug) + '/episodes/saison' + enc(season) + '#ep-' + enc(episode);
  }
  function filmUrl(slug, film) {
    return siteUrl(slug) + '/films/' + enc(film);
  }

  /* The site builds film routes from the film name: apostrophes are dropped,
   * accents folded, everything else non-alphanumeric becomes a dash
   * ("L'Aventure de l'Île de l'Horloge" -> "laventure-de-lile-de-lhorloge"). */
  function filmSlug(name) {
    return String(name == null ? '' : name)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/['\u2019\u02bc]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  /* Artwork: <static>/w{300|600|1280|1920}/Animes/<slug>/<path>[.webp] is the
   * site's own variant scheme. Season images are portrait posters; the
   * "affiche" key art is landscape and is the only one used for wide slots. */
  function assetUrl(slug, path, width) {
    var p = String(path == null ? '' : path).trim();
    if (!p) return '';
    if (/^https?:\/\//i.test(p)) return p;
    p = p.replace(/^\/+/, '');
    if (/^Animes\//i.test(p)) p = p.replace(/^Animes\/[^\/]+\//i, '');
    var w = width >= 1920 ? 1920 : width >= 1280 ? 1280 : width >= 600 ? 600 : 300;
    var suffix = /\.webp$/i.test(p) ? '' : '.webp';
    return IMG + '/w' + w + '/Animes/' + enc(slug) + '/' + encodeURI(p) + suffix;
  }

  /* The same files without the /w* prefix are the uploaded originals and keep
   * their own extension ("Saisons/saison2.jpg", not "saison2.jpg.webp"). */
  function originalArtUrl(slug, path) {
    var p = String(path == null ? '' : path).trim();
    if (!p) return '';
    if (/^https?:\/\//i.test(p)) return p;
    if (/^\/\//.test(p)) return 'https:' + p;
    p = p.replace(/^\/+/, '');
    if (/^Animes\//i.test(p)) p = p.replace(/^Animes\/[^\/]+\//i, '');
    return IMG + '/Animes/' + enc(slug) + '/' + encodeURI(p);
  }

  /* The /w* variants stop at 1920 px, while some uploaded originals are larger
   * (One Piece: 2907x4096 against 1920x2705). The header is painted full-screen
   * on high-density phones, so it takes the original when the file stays inside
   * a sane budget and the 1920 variant otherwise. */
  var HERO_SOURCE_MAX_BYTES = 2200000;

  async function heroArtUrl(slug, path, deadline) {
    var wide = assetUrl(slug, path, 1920);
    var full = originalArtUrl(slug, path);
    if (!full || full === wide) return wide;
    var size = await headSize(full, left(deadline, 2500));
    if (size > 0 && size <= HERO_SOURCE_MAX_BYTES) return full;
    return wide;
  }

  /* ------------------------------------------------------------ identities */
  /* Accepted: a site title URL, a season URL (…#ep-N), a film URL, a bare
   * slug, or mugiwara:<slug>[:s<season>:e<episode>]. */
  function parseRef(input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return null;

    var se = raw.match(/#ep-(\d+)/i) || raw.match(/[?&]episode=(\d+)/i);
    var fi = raw.match(/#film-(\d+)/i);

    var m = raw.match(/\/catalogue\/([a-z0-9][a-z0-9._-]*)\/films\/([^\/?#]+)/i);
    if (m) {
      var film = { slug: m[1].toLowerCase(), film: decodeURIComponent(m[2]).toLowerCase() };
      if (fi) film.filmIndex = Number(fi[1]);
      return film;
    }
    m = raw.match(/\/catalogue\/([a-z0-9][a-z0-9._-]*)(?:\/episodes\/saison([a-z0-9]+(?:-[a-z0-9]+)*))?/i);
    if (m) {
      var ref = { slug: m[1].toLowerCase() };
      if (m[2]) {
        ref.season = m[2].toLowerCase();
        ref.episode = se ? Number(se[1]) : 1;
      }
      return ref;
    }
    m = raw.match(/^mugiwara:([a-z0-9][a-z0-9._-]*)(?::s?([a-z0-9]+(?:-[a-z0-9]+)*):e?(\d+))?$/i);
    if (m) {
      var alt = { slug: m[1].toLowerCase() };
      if (m[2]) { alt.season = m[2].toLowerCase(); alt.episode = Number(m[3]) || 1; }
      return alt;
    }
    if (/^[a-z0-9][a-z0-9._-]*$/i.test(raw)) return { slug: raw.toLowerCase() };
    return null;
  }

  /* -------------------------------------------------------------- transport */
  async function fetchText(url, headers, timeoutMs) {
    var res = await fetchv2(url, headers || {}, 'GET', null, { timeoutMs: timeoutMs });
    var status = num(res && (res.status || res.statusCode));
    var text = '';
    if (res && typeof res.text === 'function') text = await res.text();
    else if (res && typeof res.body === 'string') text = res.body;
    return { status: status, text: String(text == null ? '' : text), headers: (res && res.headers) || {} };
  }

  async function fetchJson(url, headers, method, body, timeoutMs) {
    var res = await fetchv2(url, headers || {}, method || 'GET', body == null ? null : body, { timeoutMs: timeoutMs });
    var status = num(res && (res.status || res.statusCode));
    var data = null;
    if (res && typeof res.json === 'function') {
      try { data = await res.json(); } catch (_) { data = null; }
    } else if (res && res.json != null) {
      data = res.json;
    }
    if (data == null && res && typeof res.body === 'string' && res.body) {
      try { data = JSON.parse(res.body); } catch (_) { data = null; }
    }
    return { status: status, data: data, headers: (res && res.headers) || {} };
  }

  function baseBody(orderBy, categories, input) {
    return {
      orderBy: orderBy || 'alpha',
      filteredTypes: [],
      filteredCategories: categories || [],
      filteredThemes: [],
      filteredLang: [],
      filteredAvailability: [],
      filteredStudios: [],
      filteredOrigines: [],
      onlyFavourite: false,
      onlyToWatchLater: false,
      input: input || '',
      status: '',
      favourites: [],
      toWatchLater: []
    };
  }

  function catalogue(body, deadline, cap) {
    return fetchJson(SITE + '/api/catalogue-filters', JSON_HEADERS, 'POST', JSON.stringify(body), left(deadline, cap || 9000));
  }

  /* ------------------------------------------------------------ RSC reading */
  function flightText(html) {
    var out = '';
    var re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
    var m;
    while ((m = re.exec(html)) !== null) {
      try { out += JSON.parse(m[1]); } catch (_) { /* one malformed chunk */ }
    }
    return out;
  }

  function jsonAfter(text, marker) {
    var i = text.indexOf(marker);
    if (i < 0) return null;
    var start = text.indexOf('{', i + marker.length);
    if (start < 0) return null;
    var depth = 0, inStr = false, esc = false;
    for (var k = start; k < text.length; k++) {
      var c = text.charAt(k);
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

  function animeOfDetail(html) {
    var raw = jsonAfter(flightText(html), '"anime":');
    if (!raw) return null;
    try {
      var obj = JSON.parse(raw);
      return obj && obj.slug && obj.options ? obj : null;
    } catch (_) { return null; }
  }

  function animeOfSeason(html) {
    var raw = jsonAfter(flightText(html), '"animeServer":');
    if (!raw) return null;
    try {
      var obj = JSON.parse(raw);
      return obj && obj.slug && obj.options ? obj : null;
    } catch (_) { return null; }
  }

  function filmOptionsOf(options) {
    var fo = options && options.FILM_OPTIONS;
    return fo && Array.isArray(fo.names) && fo.names.length ? fo : null;
  }

  /* Film cards link to /catalogue/<slug>/films/<film-slug>; the links keep
   * the FILM_OPTIONS.names order, which is the index the player expects. */
  function filmLinksFrom(html, slug) {
    var out = [], seen = {}, re = /<a\b[^>]*href="\/catalogue\/([^"\/]+)\/films\/([^"\/?#]+)"/gi, m;
    while ((m = re.exec(String(html || ''))) !== null) {
      if (String(m[1]).toLowerCase() !== String(slug).toLowerCase()) continue;
      var key = decodeURIComponent(m[2]).toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      out.push(key);
    }
    return out;
  }

  /* Portrait posters: season images first, then film posters for one-shots
   * such as 5 Centimeters per Second that have no seasons at all. */
  function artworkPaths(options) {
    var paths = [], i;
    var seasons = options && Array.isArray(options.saisons) ? options.saisons : [];
    for (i = 0; i < seasons.length; i++) {
      var img = seasons[i] && seasons[i].image;
      if (img && paths.indexOf(img) === -1) paths.push(img);
    }
    if (!paths.length) {
      var fo = filmOptionsOf(options);
      if (fo) {
        for (i = 0; i < fo.names.length; i++) {
          var fim = fo.names[i] && fo.names[i].image;
          if (fim && paths.indexOf(fim) === -1) paths.push(fim);
        }
      }
    }
    return paths;
  }

  /* "2-4" is the fourth cour of season 2 and comes after "2"; side rows
   * ("1hs", "oav") carry no rank. */
  function seasonRank(id) {
    var m = String(id == null ? '' : id).match(/^(\d+)(?:-(\d+))?$/);
    return m ? [Number(m[1]), Number(m[2] || 0)] : null;
  }

  /* The site's catalogue wallpaper is the current season's poster, so the fiche
   * does the same: newest season first, older ones only as fallback. */
  function artworkCandidates(options) {
    var seasons = options && Array.isArray(options.saisons) ? options.saisons : [];
    var ranked = [], i;
    for (i = 0; i < seasons.length; i++) {
      var img = seasons[i] && seasons[i].image;
      var rank = seasonRank(seasons[i] && seasons[i].id);
      if (!img || !rank) continue;
      ranked.push({ image: img, rank: rank, order: ranked.length });
    }
    ranked.sort(function (a, b) {
      if (a.rank[0] !== b.rank[0]) return b.rank[0] - a.rank[0];
      if (a.rank[1] !== b.rank[1]) return b.rank[1] - a.rank[1];
      return a.order - b.order;
    });
    var out = [], seen = {};
    for (i = 0; i < ranked.length; i++) {
      if (seen[ranked[i].image]) continue;
      seen[ranked[i].image] = true;
      out.push(ranked[i].image);
    }
    if (!out.length) return artworkPaths(options);
    return out;
  }

  function latestSeasonImage(options) {
    var list = artworkCandidates(options);
    return list.length ? list[0] : '';
  }

  /* ----------------------------------------------------------------- cards */
  function cardsFrom(items, limit, hero) {
    var out = [], seen = {}, i;
    for (i = 0; i < (items || []).length && out.length < limit; i++) {
      var it = items[i] || {};
      var slug = String(it.slug || '').trim();
      if (!slug || seen[slug]) continue;
      seen[slug] = true;
      var title = clean(it.anime || '');
      if (!title) continue;
      var href = siteUrl(slug);
      var poster = assetUrl(slug, it.wallpaper, 600);
      var card = { id: href, href: href, type: 'video', title: title, image: poster, poster: poster };
      if (hero) {
        var wide = assetUrl(slug, it.affiche, 1280);
        if (wide) { card.image = wide; card.backdrop = wide; }
      }
      if (!card.image) continue;
      out.push(card);
    }
    return out;
  }

  function resultCards(result, limit, hero) {
    if (!result || result.status !== 200 || !result.data || !Array.isArray(result.data.animes)) return [];
    return cardsFrom(result.data.animes, limit, hero);
  }

  /* ----------------------------------------------------------------- search */
  async function searchResults(query) {
    var deadline = now() + 16000;
    var term = clean(query);
    if (!term) return [];
    /* The catalogue route ignores `input` since the site moved its search box
     * to /api/search?q=, which answers {results:[{anime, slug, wallpaper, ...}]}.
     * Old catalogue-filters rows are still accepted as a fallback shape. */
    var r = await fetchJson(SITE + '/api/search?q=' + enc(term), JSON_HEADERS, 'GET', null, left(deadline, 11000));
    if (r.status === 429) throw new Error('Mugiwara : trop de requetes, reessayez dans un instant.');
    if (r.status !== 200) throw new Error('Mugiwara : recherche indisponible (HTTP ' + r.status + ').');
    var list = r.data && Array.isArray(r.data.results) ? r.data.results
      : (r.data && Array.isArray(r.data.animes) ? r.data.animes : []);
    return cardsFrom(list, 24);
  }

  /* ---------------------------------------------------------------- details */
  async function extractDetails(urlOrId) {
    var ref = parseRef(urlOrId);
    if (!ref) throw new Error('Mugiwara : identifiant invalide.');
    var deadline = now() + 20000;
    var page = await fetchText(siteUrl(ref.slug), HTML_HEADERS, 15000);
    if (page.status === 404) throw new Error('Mugiwara : cette fiche n\'existe pas.');
    if (page.status === 200) rememberIds(ref.slug, page.text);
    var anime = page.status === 200 ? animeOfDetail(page.text) : null;
    if (!anime) throw new Error('Mugiwara : fiche illisible.');

    var options = anime.options || {};
    var seasons = Array.isArray(options.saisons) ? options.saisons : [];
    var films = filmOptionsOf(options);
    var paths = artworkPaths(options);
    var i;

    /* Season posters range from 300x400 to 1920x2880 without exposed
     * dimensions. The current season's poster is preferred; a low-resolution
     * variant falls back to the newest one that clears the size threshold. */
    var artPath = await bestArtPath(ref.slug, options, deadline) || paths[0] || '';

    /* The fiche header is painted wide and full-bleed, so it gets the largest
     * portrait variant that stays cheap to decode: the 1280 poster is
     * 1280x1920 (~10 MB decoded, 126-330 KB) against 1920x2880 (~25 MB) for the
     * 1920 variant, which made the page transition stutter. The 600 variant
     * was visibly soft once upscaled on the device. */
    var poster = artPath ? assetUrl(ref.slug, artPath, 1280) : '';
    var banner = assetUrl(ref.slug, options.affiche, 1920);
    var genres = [], themes = [];
    var cats = Array.isArray(anime.category) ? anime.category : [];
    for (i = 0; i < cats.length; i++) {
      var g = clean(cats[i]);
      if (g && genres.indexOf(g) === -1) genres.push(g);
    }
    var rawThemes = Array.isArray(anime.themes) ? anime.themes : [];
    for (i = 0; i < rawThemes.length; i++) {
      var t = clean(rawThemes[i]);
      if (t && themes.indexOf(t) === -1) themes.push(t);
    }

    var out = {
      id: siteUrl(ref.slug), href: siteUrl(ref.slug), url: SITE, type: 'video',
      title: clean(anime.anime || ''),
      description: clean(anime.synopsis || ''),
      image: poster || banner,
      poster: poster || banner,
      genres: genres,
      themes: themes,
      status: anime.airing ? 'En cours' : 'Termine',
      seasons: seasons.length
    };
    if (anime.type) out.demographic = clean(anime.type);
    /* The home header paints `backdrop` full-screen and crop-fills it, so a
     * 16:9 key art loses its sides and looks zoomed. Only the portrait season
     * poster is exposed; the wide affiche stays in `banner`. */
    if (banner) out.banner = banner;

    var total = 0, unknown = [], u, seasonCount = 0;
    for (i = 0; i < seasons.length; i++) {
      /* The grid only lists numeric seasons, so side content ("1hs", "oav")
       * must not inflate the advertised total. */
      if (!/^\d+$/.test(String(seasons[i] && seasons[i].id))) continue;
      seasonCount += 1;
      var count = seasonEpisodeCount(seasons[i]);
      total += count;
      if (!count) unknown.push(seasons[i]);
    }
    /* Airing seasons declare no episode count, so the fiche would advertise
     * 48 episodes while the grid lists 54. The public player feed is the same
     * source the episode list uses, so the total stays truthful. */
    if (unknown.length) {
      var lecture = options.EPISODES_OPTIONS ? options.EPISODES_OPTIONS.lecture : '';
      var extra = lecture ? await mapLimit(unknown, 3, function (season) {
        var until = now() + 6000;
        return seasonScriptRows(lecture, String(season.id), 'vostfr', until)
          .then(function (rows) { return maxRowLength(rows); })
          .catch(function () { return 0; });
      }) : [];
      for (u = 0; u < extra.length; u++) total += extra[u];
    }
    if (films) {
      out.films = films.names.length;
      total += films.names.length;
    }
    if (total) {
      out.episodes = total;
      out.episodeCount = total;
    }
    out.isMovie = !!(films && !seasonCount && films.names.length === 1);

    /* Advertise the language set the player can offer for this title. The
     * playback lane is chosen per episode, but the app also labels the title
     * from the catalogue's announced languages: VOSTFR and/or VF. */
    var langs = { sub: false, dub: false };
    function noteLangs(keys) {
      var kk = keysAvailability(keys);
      if (kk.sub) langs.sub = true;
      if (kk.dub) langs.dub = true;
    }
    for (i = 0; i < seasons.length; i++) {
      var langSeason = seasons[i] || {};
      noteLangs(Array.isArray(langSeason.langKeys) ? langSeason.langKeys : Object.keys(langSeason.lang || {}));
    }
    if (films) noteLangs(Object.keys(films.lang || {}));
    var languages = [];
    if (langs.sub) languages.push('VOSTFR');
    if (langs.dub) languages.push('VF');
    if (languages.length) out.languages = languages;
    return out;
  }

  /* --------------------------------------------------------------- episodes */
  function nameFromList(list, episode) {
    if (!Array.isArray(list) || !list.length) return '';
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      if (entry && num(entry.index) === episode && entry.name) return clean(entry.name);
    }
    var byOrder = list[episode - 1];
    return byOrder && byOrder.name ? clean(byOrder.name) : '';
  }

  function seasonEpisodeCount(season) {
    var count = num(season && season.episodesCount);
    if (!count && season && Array.isArray(season.episodesName)) count = season.episodesName.length;
    return count;
  }

  function maxRowLength(rows) {
    var max = 0, i, key;
    if (!rows) return 0;
    if (Array.isArray(rows)) {
      for (i = 0; i < rows.length; i++) {
        if (Array.isArray(rows[i])) max = Math.max(max, rows[i].length);
      }
      return max;
    }
    for (key in rows) if (Object.prototype.hasOwnProperty.call(rows, key)) max = Math.max(max, maxRowLength(rows[key]));
    return max;
  }

  function parseScriptRows(text) {
    var rows = [], re = /var\s+eps\d+\s*=\s*(\[[^\]]*\])/g, m;
    while ((m = re.exec(String(text == null ? '' : text))) !== null) {
      try {
        var arr = JSON.parse(m[1]);
        if (Array.isArray(arr)) rows.push(arr.map(function (u) { return String(u == null ? '' : u); }));
      } catch (_) { /* one malformed host row */ }
    }
    return rows;
  }

  var API_HEADERS = {
    'User-Agent': UA,
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'fr-FR,fr;q=0.9',
    'Referer': SITE + '/'
  };

  /* Airing seasons (Netflix/Crunchyroll simulcasts) have no host rows in the
   * flight payload. Their released episodes are published by the site's own
   * public player feed: /api/episodes-script/version gives the file version,
   * then /api/episodes-script returns `var epsN = [...]` where N is a host and
   * each entry is the URL for one episode. */
  async function seasonScriptRows(lecture, seasonId, lang, deadline) {
    if (!lecture) return [];
    var prefix = 't=' + enc(lecture) + '&saison=' + enc(seasonId) + '&lang=' + enc(lang);
    var ver = await fetchJson(SITE + '/api/episodes-script/version?' + prefix, API_HEADERS, 'GET', null, left(deadline, 6000));
    var filever = ver && ver.data && ver.data.filever ? String(ver.data.filever) : '';
    if (!filever) return [];
    var js = await fetchText(SITE + '/api/episodes-script?' + prefix + '&filever=' + enc(filever), API_HEADERS, left(deadline, 8000));
    if (js.status !== 200) return [];
    return parseScriptRows(js.text);
  }

  async function mapLimit(items, limit, fn) {
    var out = new Array(items.length), next = 0;
    async function worker() {
      while (next < items.length) {
        var idx = next++;
        out[idx] = await fn(items[idx], idx);
      }
    }
    var workers = [], w;
    for (w = 0; w < Math.min(limit, items.length); w++) workers.push(worker());
    await Promise.all(workers);
    return out;
  }

  async function extractEpisodes(seriesId) {
    var ref = parseRef(seriesId);
    if (!ref) throw new Error('Mugiwara : identifiant invalide.');
    var page = await fetchText(siteUrl(ref.slug), HTML_HEADERS, 15000);
    if (page.status === 404) throw new Error('Mugiwara : cette fiche n\'existe pas.');
    if (page.status === 200) rememberIds(ref.slug, page.text);
    var anime = page.status === 200 ? animeOfDetail(page.text) : null;
    if (!anime) throw new Error('Mugiwara : fiche illisible.');

    var options = anime.options || {};
    var seasons = Array.isArray(options.saisons) ? options.saisons : [];
    var globalNames = (options.EPISODES_OPTIONS && Array.isArray(options.EPISODES_OPTIONS.names))
      ? options.EPISODES_OPTIONS.names : [];
    var deadline = now() + 25000;

    var films = filmOptionsOf(options);
    var filmLinks = films ? filmLinksFrom(page.text, ref.slug) : [];

    /* Episode availability and film coverage run together: seasons naming a
     * single language answer from the payload, while both-language and airing
     * seasons read the season page or the public script feed. The film page
     * fetch is one extra request and stays inside the same 6-slot budget. */
    var filmTask = films
      ? filmCoverage(ref.slug, films, filmLinks, deadline).catch(function () { return null; })
      : Promise.resolve(null);
    var coverage = await mapLimit(seasons, 4, function (season) {
      if (!season || !/^\d+$/.test(String(season.id))) return Promise.resolve(null);
      return seasonCoverage(ref.slug, season, options, deadline).catch(function () { return null; });
    });
    var filmFlags = await filmTask;

    var out = [], offset = 0, s;
    for (s = 0; s < seasons.length; s++) {
      var season = seasons[s] || {};
      var id = String(season.id == null ? '' : season.id);
      if (!/^\d+$/.test(id)) continue; /* side content ("1hs", "oav") stays out */
      var cover = coverage[s];
      var count = cover && cover.count ? cover.count : seasonEpisodeCount(season);
      if (!count) continue;
      var ownNames = Array.isArray(season.episodesName) ? season.episodesName : [];
      var seasonKnown = keysAvailability(Array.isArray(season.langKeys)
        ? season.langKeys
        : Object.keys(season.lang || {}));

      var image = assetUrl(ref.slug, season.image, 300);
      for (var e = 1; e <= count; e++) {
        var title = ownNames.length ? nameFromList(ownNames, e) : '';
        if (!title) {
          var global = globalNames[offset + e - 1];
          if (global && global.name) title = clean(global.name);
        }
        var entry = {
          number: e,
          episodeNumber: e,
          href: episodeUrl(ref.slug, id, e),
          title: title || ('Episode ' + e),
          season: Number(id)
        };
        if (image) entry.image = image;
        /* Flags are per episode: a dub can stop before the sub, and the app
         * must not offer VF for an episode that has no VF player. Every entry
         * carries both booleans; if the exact rows could not be read, fall
         * back to the season's announced languages instead of omitting them. */
        entry.subAvailable = cover ? !!(cover.sub && cover.sub[e]) : seasonKnown.sub;
        entry.dubAvailable = cover ? !!(cover.dub && cover.dub[e]) : seasonKnown.dub;
        out.push(entry);
      }
      if (!ownNames.length) offset += count;
    }

    /* Films live in FILM_OPTIONS.names and have no seasons at all, so they are
     * appended as season-less entries ("5 Centimeters per Second" was empty). */
    if (films) {
      for (s = 0; s < films.names.length; s++) {
        var filmName = clean(films.names[s] && films.names[s].name);
        if (!filmName) continue;
        var film = filmLinks[s] || filmSlug(filmName);
        if (!film) continue;
        var filmEntry = {
          number: s + 1,
          episodeNumber: s + 1,
          href: filmUrl(ref.slug, film) + '#film-' + s,
          title: filmName,
          season: null
        };
        var filmFlag = (filmFlags && filmFlags[s]) || keysAvailability(Object.keys(films.lang || {}));
        filmEntry.subAvailable = !!filmFlag.sub;
        filmEntry.dubAvailable = !!filmFlag.dub;
        filmEntry.isMovie = true;
        out.push(filmEntry);
      }
    }

    if (!out.length) throw new Error('Mugiwara : aucun episode liste pour ce titre.');
    return out;
  }

  /* -------------------------------------------------------------- streaming */
  function headerOf(headers, name) {
    if (!headers) return '';
    var direct = headers[name] || headers[name.toLowerCase()] || headers[name.toUpperCase()];
    return direct == null ? '' : String(direct);
  }

  function hostOf(url) {
    return String(url || '').replace(/^https?:\/\//i, '').split(/[\/?#]/)[0].toLowerCase();
  }

  function hostRank(url) {
    var host = hostOf(url);
    if (/^(?:[a-z0-9-]+\.)?(?:ansembed|voembed)\./.test(host)) return 0;
    if (/^(?:[a-z0-9-]+\.)?uqload\./.test(host)) return 1;
    return 2;
  }

  function laneTag(lang) {
    var l = String(lang == null ? '' : lang).toLowerCase();
    return (l === 'dub' || l === 'vf' || l === 'va') ? 'dub' : 'sub';
  }

  function laneName(tag) { return tag === 'dub' ? 'VF' : 'VOSTFR'; }

  /* Audio keys are not uniform: one season may expose "vf", another
   * "vf1"/"vf2" or "VF Crun.". "vostfr" is the only sub prefix; "va"/"vkr"
   * are other audio languages and are never served as French VF. */
  function languageKeysIn(lang, tag) {
    if (!lang) return [];
    var re = tag === 'dub' ? /^vf/i : /^vostfr/i;
    var keys = [], k;
    for (k in lang) {
      if (Object.prototype.hasOwnProperty.call(lang, k) && re.test(k)) keys.push(k);
    }
    function rank(key) {
      var l = key.toLowerCase();
      if (l === (tag === 'dub' ? 'vf' : 'vostfr')) return 0;
      return /^(?:vf|vostfr)\d+$/.test(l) ? 1 : 2;
    }
    keys.sort(function (a, b) { return rank(a) - rank(b); });
    return keys;
  }

  function languageKeys(season, tag) {
    return languageKeysIn(season && season.lang, tag);
  }

  /* The app shows its VF/VOSTFR choice from the per-episode availability
   * flags, so a season-level language list is not enough: a VF dub can lag
   * behind the VOSTFR release. These helpers read the same host rows playback
   * uses and report availability for each episode number. */
  function keysAvailability(keys) {
    var sub = false, dub = false, i;
    for (i = 0; i < (keys || []).length; i++) {
      var k = String(keys[i] || '');
      if (/^vostfr/i.test(k)) sub = true;
      if (/^vf/i.test(k)) dub = true;
    }
    return { sub: sub, dub: dub };
  }

  function rowsHaveValue(rows, index) {
    if (!Array.isArray(rows) || index < 1) return false;
    for (var i = 0; i < rows.length; i++) {
      if (Array.isArray(rows[i]) && String(rows[i][index - 1] == null ? '' : rows[i][index - 1]).trim()) return true;
    }
    return false;
  }

  function coverageFromRows(rows, count) {
    var out = [], e;
    for (e = 1; e <= count; e++) out[e] = rowsHaveValue(rows, e);
    return out;
  }

  function fillCoverage(count, value) {
    var out = [], e;
    for (e = 1; e <= count; e++) out[e] = value;
    return out;
  }

  function coverageFromLang(lang, count) {
    var subKeys = languageKeysIn(lang, 'sub');
    var dubKeys = languageKeysIn(lang, 'dub');
    var sub = [], dub = [], e, i;
    for (e = 1; e <= count; e++) {
      var s = false, d = false;
      for (i = 0; i < subKeys.length; i++) if (rowsHaveValue(lang[subKeys[i]], e)) { s = true; break; }
      for (i = 0; i < dubKeys.length; i++) if (rowsHaveValue(lang[dubKeys[i]], e)) { d = true; break; }
      sub[e] = s;
      dub[e] = d;
    }
    return { sub: sub, dub: dub };
  }

  /* One numeric season -> released episode count plus per-episode VOSTFR/VF
   * availability. Completed seasons expose host rows on their season page;
   * airing seasons expose no rows and are read from the public script feed. */
  async function seasonCoverage(slug, season, options, deadline) {
    var id = String(season && season.id == null ? '' : season.id);
    var count = seasonEpisodeCount(season);
    var lang = season && season.lang && typeof season.lang === 'object' ? season.lang : null;
    var keys = Array.isArray(season && season.langKeys)
      ? season.langKeys.slice()
      : (lang ? Object.keys(lang) : []);
    var lecture = options && options.EPISODES_OPTIONS ? options.EPISODES_OPTIONS.lecture : '';
    var rowsCount = lang ? maxRowLength(lang) : 0;
    var known = keysAvailability(keys);

    /* The caller's 25 s budget also bounds the whole enrichment pass: once it
     * is spent, use the payload's language list instead of starting requests
     * that cannot finish in time. */
    if (now() > deadline) {
      var capped = Math.max(count, rowsCount);
      if (!capped) return { count: 0, sub: [], dub: [], known: false };
      return {
        count: capped,
        sub: fillCoverage(capped, known.sub),
        dub: fillCoverage(capped, known.dub),
        known: keys.length > 0
      };
    }

    if (rowsCount) {
      count = Math.max(count, rowsCount);
      var ownCover = coverageFromLang(lang, count);
      return { count: count, sub: ownCover.sub, dub: ownCover.dub, known: true };
    }

    /* A season that names only one language cannot hide another one, so the
     * detail payload already answers every episode without a request. */
    if (count && keys.length && known.sub !== known.dub) {
      return {
        count: count,
        sub: fillCoverage(count, known.sub),
        dub: fillCoverage(count, known.dub),
        known: true
      };
    }

    /* A both-language season can still have holes (the VF of One Piece S10
     * covers 211 of 222 episodes). The season page carries the same rows
     * playback reads and gives the exact per-episode answer in one request. */
    var page = null;
    try {
      page = await fetchText(siteUrl(slug) + '/episodes/saison' + enc(id), HTML_HEADERS, left(deadline, 8000));
    } catch (_) { page = null; }
    if (page && page.status === 200) {
      var anime = animeOfSeason(page.text);
      var list = anime && Array.isArray(anime.options.saisons) ? anime.options.saisons : [];
      var self = null, i;
      for (i = 0; i < list.length; i++) {
        if (list[i] && String(list[i].id) === id) { self = list[i]; break; }
      }
      if (self) {
        if (anime.options.EPISODES_OPTIONS && anime.options.EPISODES_OPTIONS.lecture) {
          lecture = anime.options.EPISODES_OPTIONS.lecture;
        }
        var selfLang = self.lang && typeof self.lang === 'object' ? self.lang : null;
        var selfCount = selfLang ? maxRowLength(selfLang) : 0;
        if (selfCount) {
          count = Math.max(count, selfCount);
          var pageCover = coverageFromLang(selfLang, count);
          return { count: count, sub: pageCover.sub, dub: pageCover.dub, known: true };
        }
        if (!keys.length) {
          keys = Array.isArray(self.langKeys)
            ? self.langKeys.slice()
            : (Array.isArray(self.langToShow) ? self.langToShow.slice() : []);
          known = keysAvailability(keys);
        }
      }
    }

    /* The season page announced both languages but its rows were unavailable:
     * keep the announced flags rather than inventing per-episode gaps. */
    if (count && known.sub && known.dub) {
      return {
        count: count,
        sub: fillCoverage(count, true),
        dub: fillCoverage(count, true),
        known: true
      };
    }

    /* Airing seasons have no host rows in the flight payload. The public
     * episodes-script feed is the released-episode list for each language. */
    var subRows = [], dubRows = [];
    if (lecture) {
      var pair = await Promise.all([
        seasonScriptRows(lecture, id, 'vostfr', deadline).catch(function () { return []; }),
        seasonScriptRows(lecture, id, 'vf', deadline).catch(function () { return []; })
      ]);
      subRows = pair[0] || [];
      dubRows = pair[1] || [];
    }
    var subMax = maxRowLength(subRows), dubMax = maxRowLength(dubRows);
    if (!count) count = Math.max(subMax, dubMax);
    if (!count) return { count: 0, sub: [], dub: [], known: false };
    return {
      count: count,
      sub: subMax ? coverageFromRows(subRows, count) : fillCoverage(count, known.sub),
      dub: dubMax ? coverageFromRows(dubRows, count) : fillCoverage(count, known.dub),
      known: !!(subMax || dubMax || keys.length)
    };
  }

  /* Film pages repeat the full FILM_OPTIONS block (all films of the title),
   * so one page yields the language rows for every film card at once. */
  async function filmCoverage(slug, films, links, deadline) {
    var names = films && Array.isArray(films.names) ? films.names : [];
    if (!names.length) return null;
    var first = links[0] || filmSlug(names[0] && names[0].name);
    if (!first) return null;
    var page = null;
    try {
      page = await fetchText(filmUrl(slug, first), HTML_HEADERS, left(deadline, 9000));
    } catch (_) { page = null; }
    if (!page || page.status !== 200) return null;
    var anime = animeOfSeason(page.text);
    var pageFilms = anime && filmOptionsOf(anime.options);
    if (!pageFilms) return null;
    var lang = pageFilms.lang && typeof pageFilms.lang === 'object' ? pageFilms.lang : null;
    if (!lang || !maxRowLength(lang)) return null;

    var subKeys = languageKeysIn(lang, 'sub');
    var dubKeys = languageKeysIn(lang, 'dub');
    var pageNames = Array.isArray(pageFilms.names) ? pageFilms.names : [];
    var bySlug = {}, i, k;
    for (i = 0; i < pageNames.length; i++) {
      var pageSlug = filmSlug(pageNames[i] && pageNames[i].name);
      if (pageSlug && !bySlug[pageSlug]) bySlug[pageSlug] = i + 1;
    }
    var out = [];
    for (i = 0; i < names.length; i++) {
      var key = filmSlug(names[i] && names[i].name);
      var index = bySlug[key] || (pageNames.length === names.length ? i + 1 : 0);
      if (!index) { out.push(null); continue; }
      var sub = false, dub = false;
      for (k = 0; k < subKeys.length; k++) if (rowsHaveValue(lang[subKeys[k]], index)) { sub = true; break; }
      for (k = 0; k < dubKeys.length; k++) if (rowsHaveValue(lang[dubKeys[k]], index)) { dub = true; break; }
      out.push({ sub: sub, dub: dub });
    }
    return out;
  }

  function embedAt(rows, index) {
    var urls = [], seen = {}, i;
    if (!Array.isArray(rows) || index < 1) return urls;
    for (i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (!Array.isArray(row) || !row[index - 1]) continue;
      var url = String(row[index - 1]).trim();
      if (!/^https?:\/\//i.test(url) || seen[url]) continue;
      seen[url] = true;
      urls.push(url);
    }
    urls.sort(function (a, b) { return hostRank(a) - hostRank(b); });
    return urls;
  }

  function embedCandidates(season, key, episode) {
    var rows = season && season.lang ? season.lang[key] : null;
    return Array.isArray(rows) ? embedAt(rows, episode) : [];
  }

  /* Playback headers. The ansembed/voembed (Vidmoly) and uqload HLS hosts
   * answer any client when no Referer is sent, and uqload serves a decoy
   * 720p playlist when the Referer names another site. Headered HLS is also
   * what the app relays through its local HLS proxy, which an AirPlay
   * receiver cannot reach. So every resolved stream is checked without
   * headers first and returned with none when that works; the fetch headers
   * are kept only when the CDN really refuses a bare request. */
  var PLAIN_EMBED_HEADERS = {
    'User-Agent': UA,
    'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8'
  };
  var PLAIN_STREAM_HEADERS = { 'User-Agent': UA, 'Accept': '*/*' };
  var RANGE_HEADERS = { 'Range': 'bytes=0-1023' };

  function stripBom(text) {
    return String(text == null ? '' : text).replace(/^\uFEFF/, '').replace(/^\s+/, '');
  }

  function masterFromHtml(html, base) {
    var text = String(html == null ? '' : html)
      .replace(/\\u0026/gi, '&')
      .replace(/\\\//g, '/')
      .replace(/&amp;/g, '&');
    var re = /(?:file|src|url)\s*[:=]\s*['"]([^'"]+)['"]/gi;
    var m;
    while ((m = re.exec(text)) !== null) {
      var candidate = resolveUrl(base, m[1]);
      if (/\.m3u8(?:[?#]|$)/i.test(candidate)) return candidate;
    }
    m = text.match(/https?:\/\/[^\s'"<>]+\.m3u8[^\s'"<>]*/i);
    return m ? resolveUrl(base, m[0]) : '';
  }

  /* uqload packs its jwplayer setup with the Dean Edwards packer. The payload
   * holds the only stream URL, so it is unpacked here as text: the packer is
   * a numbered word-table substitution and needs no script execution. */
  function unpackPacker(html) {
    var block = String(html == null ? '' : html);
    var at = block.indexOf('eval(function(p,a,c,k,e,d)');
    if (at < 0) return '';
    var end = block.indexOf('</script>', at);
    if (end > at) block = block.slice(at, end);
    var m = block.match(/\}\('((?:\\.|[^'\\])*)',(\d+),(\d+),'((?:\\.|[^'\\])*)'\.split\('\|'\)\)/);
    if (!m) return '';
    var p = m[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    var base = Number(m[2]), count = Number(m[3]), words = m[4].split('|');
    if (!(base >= 2 && base <= 62) || !(count > 0 && count < 20000)) return '';
    for (var i = count - 1; i >= 0; i--) {
      if (words[i]) p = p.replace(new RegExp('\\b' + i.toString(base) + '\\b', 'g'), words[i]);
    }
    return p;
  }

  function m3u8In(text, base) {
    var cleanText = String(text == null ? '' : text).replace(/\\\//g, '/');
    var m = cleanText.match(/file\s*:\s*["']([^"']+\.m3u8[^"']*)["']/i)
      || cleanText.match(/https?:\/\/[^\s'"\\<>]+\.m3u8[^\s'"\\<>]*/i);
    if (!m) return '';
    return resolveUrl(base, m[1] || m[0]);
  }

  function masterForEmbed(embedUrl, html) {
    var host = hostOf(embedUrl);
    if (/uqload\./.test(host)) {
      var packed = unpackPacker(html);
      return m3u8In(packed, embedUrl) || masterFromHtml(html, embedUrl);
    }
    var direct = masterFromHtml(html, embedUrl);
    if (direct) return direct;
    return m3u8In(unpackPacker(html), embedUrl);
  }

  function parseVariants(masterUrl, playlist) {
    var lines = String(playlist || '').split(/\r?\n/), variants = [], seen = {}, i;
    for (i = 0; i < lines.length; i++) {
      if (!/^#EXT-X-STREAM-INF:/i.test(lines[i])) continue;
      var res = String(lines[i]).match(/RESOLUTION=(\d+)x(\d+)/i);
      var bwm = String(lines[i]).match(/BANDWIDTH=(\d+)/i);
      var uri = '';
      for (var j = i + 1; j < lines.length; j++) {
        var line = lines[j].replace(/^\s+|\s+$/g, '');
        if (!line) continue;
        if (line.charAt(0) !== '#') { uri = line; break; }
      }
      if (!uri) continue;
      var url = resolveUrl(masterUrl, uri);
      if (seen[url]) continue;
      seen[url] = true;
      variants.push({ url: url, height: res ? Number(res[2]) : 0, bandwidth: bwm ? Number(bwm[1]) : 0 });
    }
    variants.sort(function (a, b) { return (b.height - a.height) || (b.bandwidth - a.bandwidth); });
    return variants;
  }

  function firstSegmentUrl(playlist, baseUrl) {
    var lines = String(playlist || '').split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/^\s+|\s+$/g, '');
      if (!line || line.charAt(0) === '#') continue;
      return resolveUrl(baseUrl, line);
    }
    return '';
  }

  /* A real first segment is an MPEG-TS sync byte 'G' or an ISO-BMFF box, with
   * a media content type. The uqload decoy playlist answers a .m3u8 document
   * to a segment request, which this rejects. */
  async function segmentIsVideo(segUrl, headers, deadline) {
    var res = await fetchText(segUrl, merge(headers || {}, RANGE_HEADERS), left(deadline, 5000));
    if (res.status !== 200 && res.status !== 206) return false;
    var ct = headerOf(res.headers, 'content-type').toLowerCase();
    if (ct.indexOf('mpegurl') !== -1 || ct.indexOf('text/html') !== -1 || ct.indexOf('json') !== -1) return false;
    var head = String(res.text == null ? '' : res.text).slice(0, 16);
    if (head.charAt(0) === 'G') return true;
    var box = head.slice(4, 8);
    return box === 'ftyp' || box === 'styp' || box === 'moof' || box === 'sidx';
  }

  async function verifyStream(masterUrl, playlist, variants, headers, deadline) {
    if (variants && variants.length) {
      var variant = await fetchText(variants[0].url, headers, left(deadline, 6000));
      if (variant.status !== 200) return false;
      var media = stripBom(variant.text);
      if (media.indexOf('#EXTM3U') !== 0) return false;
      var seg = firstSegmentUrl(media, variants[0].url);
      return seg ? segmentIsVideo(seg, headers, deadline) : false;
    }
    if (String(playlist || '').indexOf('#EXTINF') === -1) return false;
    var directSeg = firstSegmentUrl(playlist, masterUrl);
    return directSeg ? segmentIsVideo(directSeg, headers, deadline) : false;
  }

  function hostLabelOf(host) {
    if (/ansembed/.test(host)) return 'Ansembed';
    if (/voembed/.test(host)) return 'Voembed';
    if (/uqload/.test(host)) return 'Uqload';
    return 'Direct';
  }

  function packLane(tag, masterUrl, variants, headers, hostLabel) {
    var name = laneName(tag);
    var suffix = hostLabel ? (hostLabel + ' ' + name) : name;
    var streams = [], qualities = [], i;
    var autoLabel = tag + ' Auto (' + suffix + ')';
    if (!variants.length) {
      streams.push(autoLabel, masterUrl);
      qualities.push({ label: autoLabel, url: masterUrl, headers: headers });
      var autoQuality = 'Mugiwara \u00b7 Auto (' + suffix + ')';
      return {
        lang: tag, url: masterUrl, headers: headers, quality: autoQuality, defaultQuality: autoQuality,
        streams: streams, qualities: qualities,
        server: {
          name: 'Mugiwara ' + suffix, label: 'Auto', url: masterUrl, headers: headers,
          streamType: 'hls', lang: tag, subtitles: [], qualities: qualities.slice()
        }
      };
    }

    var best = variants[0];
    for (i = 0; i < variants.length; i++) {
      var q = variants[i].height ? (variants[i].height + 'p') : 'Auto';
      var label = tag + ' ' + q + ' (' + suffix + ')';
      streams.push(label, variants[i].url);
      qualities.push({ label: label, height: variants[i].height || undefined, url: variants[i].url, headers: headers });
    }
    qualities.push({ label: autoLabel, url: masterUrl, headers: headers });
    var quality = 'Mugiwara \u00b7 ' + (best.height ? (best.height + 'p') : 'Auto') + ' (' + suffix + ')';
    return {
      lang: tag, url: best.url, headers: headers, quality: quality, defaultQuality: quality,
      streams: streams, qualities: qualities,
      server: {
        name: 'Mugiwara ' + suffix, label: best.height ? (best.height + 'p') : 'Auto',
        url: best.url, headers: headers, streamType: 'hls', lang: tag,
        subtitles: [], qualities: qualities.slice()
      }
    };
  }

  async function resolveProvider(embedUrl, tag, deadline) {
    try {
      var host = hostOf(embedUrl);
      var uq = /uqload\./.test(host);
      var embed = await fetchText(embedUrl, uq ? PLAIN_EMBED_HEADERS : HTML_HEADERS, left(deadline, 7000));
      if (embed.status !== 200) return null;
      var masterUrl = masterForEmbed(embedUrl, embed.text);
      if (!masterUrl) return null;
      var fetchHeaders = uq ? PLAIN_STREAM_HEADERS : STREAM_HEADERS;
      var master = await fetchText(masterUrl, fetchHeaders, left(deadline, 8000));
      if (master.status !== 200) return null;
      var masterText = stripBom(master.text);
      if (masterText.indexOf('#EXTM3U') !== 0) return null;
      var variants = parseVariants(masterUrl, masterText);
      var headers = null;
      if (await verifyStream(masterUrl, masterText, variants, {}, left(deadline, 8000))) headers = {};
      else if (await verifyStream(masterUrl, masterText, variants, fetchHeaders, left(deadline, 8000))) headers = fetchHeaders;
      if (!headers) return null;
      return {
        host: hostLabelOf(host), masterUrl: masterUrl, playlist: masterText,
        variants: variants, headers: headers
      };
    } catch (_) {
      return null;
    }
  }

  /* Waits for every probe, but once one host answers, the others only get a
   * short grace window to join as verified backups. */
  function collectProviders(promises, graceMs) {
    return new Promise(function (resolve) {
      var pending = promises.length, results = new Array(promises.length), done = false, timer = null;
      var canTime = typeof setTimeout === 'function' && typeof clearTimeout === 'function';
      if (!pending) return resolve([]);
      function finish() {
        if (done) return;
        done = true;
        if (timer && canTime) clearTimeout(timer);
        var out = [];
        for (var i = 0; i < results.length; i++) if (results[i]) out.push(results[i]);
        resolve(out);
      }
      for (var i = 0; i < promises.length; i++) {
        (function (idx) {
          Promise.resolve(promises[idx]).then(function (value) {
            if (done) return;
            results[idx] = value || null;
            if (value && !timer && canTime) timer = setTimeout(finish, graceMs);
            if (--pending === 0) finish();
          }, function () {
            if (done) return;
            if (--pending === 0) finish();
          });
        })(i);
      }
    });
  }

  function composeStream(tag, providers) {
    var lanes = [], seenLabels = {}, i, j;
    for (i = 0; i < providers.length; i++) {
      var p = providers[i];
      var lane = packLane(tag, p.masterUrl, p.variants, p.headers, i === 0 ? '' : p.host);
      lanes.push(lane);
    }
    var primary = lanes[0];
    var qualities = primary.qualities.slice();
    for (j = 0; j < qualities.length; j++) seenLabels[qualities[j].label] = true;
    for (i = 1; i < lanes.length; i++) {
      var extra = lanes[i].qualities;
      for (j = 0; j < extra.length; j++) {
        var entry = { label: extra[j].label, url: extra[j].url, headers: extra[j].headers };
        if (extra[j].height) entry.height = extra[j].height;
        if (seenLabels[entry.label]) continue;
        seenLabels[entry.label] = true;
        qualities.push(entry);
      }
    }
    return {
      url: primary.url,
      headers: primary.headers,
      streamType: 'hls',
      quality: primary.quality,
      defaultQuality: primary.defaultQuality,
      streams: primary.streams,
      qualities: qualities,
      servers: lanes.map(function (lane) { return lane.server; }),
      subtitles: [],
      lang: primary.lang,
      provider: 'Mugiwara'
    };
  }

  function filmIndexOf(names, ref) {
    if (typeof ref.filmIndex === 'number' && ref.filmIndex >= 0 && ref.filmIndex < names.length) return ref.filmIndex;
    var want = String(ref.film || '').toLowerCase();
    for (var i = 0; i < names.length; i++) {
      if (filmSlug(names[i] && names[i].name) === want) return i;
    }
    return -1;
  }

  /* Film pages carry FILM_OPTIONS.lang with one row per host; each row is the
   * per-film URL list, so the film index picks the URL inside every row. */
  async function extractFilmStream(ref, tag, deadline) {
    var name = laneName(tag);
    var page = await fetchText(filmUrl(ref.slug, ref.film), HTML_HEADERS, left(deadline, 13000));
    if (page.status === 404) return streamFail('Mugiwara : ce film n\'existe pas.', tag);
    if (page.status !== 200) return streamFail('Mugiwara : la page du film n\'a pas repondu (HTTP ' + page.status + ').', tag);
    var anime = animeOfSeason(page.text);
    var films = anime && filmOptionsOf(anime.options);
    if (!films) return streamFail('Mugiwara : les lecteurs de ce film sont illisibles.', tag);

    var index = filmIndexOf(films.names, ref);
    if (index < 0) return streamFail('Mugiwara : ce film est introuvable dans la fiche.', tag);

    var keys = languageKeysIn(films.lang, tag);
    if (!keys.length) return streamFail('Mugiwara : ce film n\'a pas de ' + name + '.', tag);

    var providers = [];
    for (var ki = 0; ki < keys.length && !providers.length; ki++) {
      providers = await probeEmbeds(embedAt(films.lang[keys[ki]], index + 1), tag, deadline).catch(function () { return []; });
    }
    if (!providers.length) return streamFail('Mugiwara : aucun lecteur ' + name + ' n\'a fourni de flux pour ce film.', tag);
    return composeStream(tag, providers);
  }

  async function laneProviders(season, keys, tag, episode, deadline) {
    for (var i = 0; i < (keys || []).length; i++) {
      if (now() > deadline) return [];
      var urls = embedCandidates(season, keys[i], episode);
      if (!urls.length) continue;
      var list = await probeEmbeds(urls, tag, deadline);
      if (list && list.length) return list;
    }
    return [];
  }

  function isSupportedEmbed(url) {
    var host = hostOf(url);
    return /(?:^|\.)(?:ansembed|voembed)\./.test(host) || /(?:^|\.)uqload\./.test(host);
  }

  /* The season rows list ansembed/voembed and uqload first for the hosts this
   * module can resolve; the remaining hosts only get a try when neither is
   * listed. Every supported host is probed together so verified backups reach
   * the Servers picker and the app's automatic server fallback. */
  async function probeEmbeds(urls, tag, deadline) {
    var known = [], other = [], i;
    for (i = 0; i < (urls || []).length; i++) {
      var u = urls[i];
      if (!u) continue;
      if (isSupportedEmbed(u)) known.push(u);
      else other.push(u);
    }
    var picks = (known.length ? known : other).slice(0, known.length ? 3 : 2);
    if (!picks.length) return [];
    var pending = picks.map(function (embedUrl) {
      return resolveProvider(embedUrl, tag, deadline).catch(function () { return null; });
    });
    return collectProviders(pending, 1500);
  }

  function streamFail(message, tag) {
    return { streams: [], subtitles: [], lang: tag === 'dub' ? 'dub' : 'sub', provider: 'Mugiwara', error: { message: message } };
  }

  /* -------------------------------------------------------- intro / outro */
  /* AniSkip publishes skip intervals keyed by MyAnimeList episode. The title
   * page links that id (season pages do not). AniList then gives the released
   * episode counts needed to place a site season on the MAL numbering: either
   * the site splits one MAL entry into arcs, or each TV season is its own MAL
   * entry reached through the SEQUEL chain. A mapping is used only when a
   * season boundary matches exactly. AniSkip times the original TV cut, so a
   * re-cut French dub can sit a few seconds off; both languages still get the
   * markers, and every failure is silent: playback never depends on them. The
   * whole lookup runs on a short budget after the season page, because an
   * external API that is slow must not hold the player back. */
  var ANISKIP = 'https://api.aniskip.com/v2/skip-times/';
  var ANILIST = 'https://graphql.anilist.co';
  var SKIP_HEADERS = { 'User-Agent': UA, 'Accept': 'application/json' };
  var GRAPH_HEADERS = { 'User-Agent': UA, 'Accept': 'application/json', 'Content-Type': 'application/json' };
  var IDS_TTL = 7 * 24 * 60 * 60 * 1000;
  var CHAIN_TTL = 6 * 60 * 60 * 1000;
  var SKIP_TTL = 6 * 60 * 60 * 1000;
  var CHAIN_HOPS = 5;
  var idsCache = {}, mediaCache = {}, chainCache = {}, skipCache = {};

  function malFrom(html) {
    var m = String(html || '').match(/myanimelist\.net\/anime\/(\d+)/);
    return m ? num(m[1]) : 0;
  }

  /* The fiche and the episode list already read the title page, so the MAL id
   * is cached there for free and playback does not fetch that page again. */
  function rememberIds(slug, html) {
    var hit = idsCache[slug];
    if (hit && now() - hit.at < IDS_TTL) return;
    idsCache[slug] = { ids: { mal: malFrom(html) }, at: now() };
  }

  async function titleIds(slug, deadline) {
    var hit = idsCache[slug];
    if (hit && now() - hit.at < IDS_TTL) return hit.ids;
    var ids = { mal: 0 }, answered = false;
    try {
      var page = await fetchText(siteUrl(slug), HTML_HEADERS, left(deadline, 1000));
      if (page.status === 200) {
        answered = true;
        ids.mal = malFrom(page.text);
      }
    } catch (_) { /* ids stay unknown */ }
    if (answered) idsCache[slug] = { ids: ids, at: now() };
    return ids;
  }

  var MEDIA_QUERY = 'query($id:Int){Media(idMal:$id,type:ANIME){idMal episodes ' +
    'nextAiringEpisode{episode} relations{edges{relationType node{idMal format episodes ' +
    'nextAiringEpisode{episode}}}}}}';

  async function fetchMedia(malId, deadline) {
    var key = String(malId);
    var hit = mediaCache[key];
    if (hit && now() - hit.at < CHAIN_TTL) return hit.media;
    try {
      var body = JSON.stringify({ query: MEDIA_QUERY, variables: { id: Number(malId) } });
      var r = await fetchJson(ANILIST, GRAPH_HEADERS, 'POST', body, left(deadline, 700));
      if (r.status === 200) {
        var media = r.data && r.data.data ? r.data.data.Media : null;
        mediaCache[key] = { media: media, at: now() };
        return media;
      }
    } catch (_) { /* unknown */ }
    return null;
  }

  /* One node per MAL entry, with the episodes already released (an airing
   * entry publishes a planned total it has not reached yet). */
  function chainNode(media, fallbackMal) {
    var released;
    if (media && media.nextAiringEpisode) released = Math.max(0, num(media.nextAiringEpisode.episode) - 1);
    else released = num(media && media.episodes);
    return {
      mal: num(media && media.idMal) || num(fallbackMal),
      released: released
    };
  }

  /* The next television sequel of an entry. Several TV sequels make the chain
   * ambiguous, so the mapping is abandoned instead of guessing. */
  function sequelOf(media) {
    var edges = media && media.relations && Array.isArray(media.relations.edges) ? media.relations.edges : [];
    var found = null;
    for (var i = 0; i < edges.length; i++) {
      var edge = edges[i] || {};
      if (edge.relationType !== 'SEQUEL') continue;
      var node = edge.node || {};
      var format = String(node.format || '');
      if (!num(node.idMal) || (format !== 'TV' && format !== 'ONA')) continue;
      if (found) return null;
      found = node;
    }
    return found;
  }

  /* baseMal is chain[0]; each hop is one AniList request, cached per base id. */
  async function sequelChain(baseMal, want, deadline) {
    var key = String(baseMal);
    var framed = Math.min(want, CHAIN_HOPS);
    var hit = chainCache[key];
    var nodes = [], done = false;
    if (hit && now() - hit.at < CHAIN_TTL) {
      if (hit.nodes.length >= framed || hit.done) return hit.nodes;
      nodes = hit.nodes.slice();
      done = hit.done;
    }
    while (!done && nodes.length < framed && now() <= deadline) {
      var lastMal = nodes.length ? nodes[nodes.length - 1].mal : baseMal;
      var media = await fetchMedia(lastMal, deadline);
      if (!media) break;
      if (!nodes.length) nodes.push(chainNode(media, baseMal));
      var next = sequelOf(media);
      if (!next) { done = true; break; }
      var node = chainNode(next);
      var loop = false, i;
      for (i = 0; i < nodes.length; i++) if (nodes[i].mal === node.mal) loop = true;
      if (!node.mal || loop) { done = true; break; }
      nodes.push(node);
    }
    if (nodes.length && (done || nodes.length >= framed)) {
      chainCache[key] = { nodes: nodes.slice(), at: now(), done: done };
    }
    return nodes;
  }

  /* Numeric seasons in continuity order ("2-4" is the fourth cour of season 2);
   * side rows (hs, oav) carry no rank and do not move MAL numbering. */
  function orderedSeasons(seasons) {
    var out = [], i;
    for (i = 0; i < (seasons || []).length; i++) {
      var rank = seasonRank(seasons[i] && seasons[i].id);
      if (rank) out.push({ rank: rank, count: seasonEpisodeCount(seasons[i]) });
    }
    out.sort(function (a, b) {
      if (a.rank[0] !== b.rank[0]) return a.rank[0] - b.rank[0];
      return a.rank[1] - b.rank[1];
    });
    return out;
  }

  function seasonIndex(ordered, seasonId) {
    var rank = seasonRank(seasonId);
    if (!rank) return -1;
    for (var i = 0; i < ordered.length; i++) {
      if (ordered[i].rank[0] === rank[0] && ordered[i].rank[1] === rank[1]) return i;
    }
    return -1;
  }

  /* A season starting exactly on a sequel's first episode is that sequel's
   * continuity; otherwise an arc-split entry keeps the same MAL numbering. Any
   * unknown preceding count, or an episode past the released total, means the
   * episode cannot be placed and gets no markers. */
  async function mappedEpisode(ids, ordered, index, episode, base, deadline) {
    var offset = 0, i;
    for (i = 0; i < index; i++) {
      if (!ordered[i].count) return null;
      offset += ordered[i].count;
    }

    if (offset > 0) {
      var nodes = await sequelChain(ids.mal, index + 1, deadline);
      var start = 0;
      for (i = 0; i < nodes.length; i++) {
        if (start === offset) {
          if (!nodes[i].released || episode > nodes[i].released) return null;
          return { mal: nodes[i].mal, episode: episode };
        }
        start += nodes[i].released;
        if (start > offset) break;
      }
    }

    var absolute = offset + episode;
    if (base.released > 0) {
      if (absolute <= base.released) return { mal: base.mal || ids.mal, episode: absolute };
    } else if (absolute === episode) {
      return { mal: base.mal || ids.mal, episode: absolute };
    }
    return null;
  }

  function rangeOf(interval) {
    if (!interval || typeof interval !== 'object') return null;
    var start = num(interval.startTime), end = num(interval.endTime);
    if (!(end > start) || start < 0) return null;
    return { start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000 };
  }

  async function skipMarkers(malId, episode, deadline) {
    var key = String(malId) + ':' + episode;
    var hit = skipCache[key];
    if (hit && now() - hit.at < SKIP_TTL) return hit.markers;
    var markers = null, answered = false;
    try {
      var r = await fetchJson(ANISKIP + enc(malId) + '/' + enc(episode) +
        '?types%5B%5D=op&types%5B%5D=ed&episodeLength=0', SKIP_HEADERS, 'GET', null, left(deadline, 700));
      if (r.status === 200) {
        answered = true;
        var list = r.data && r.data.found && Array.isArray(r.data.results) ? r.data.results : [];
        var intro = null, outro = null, i;
        for (i = 0; i < list.length; i++) {
          var entry = list[i] || {};
          if (entry.skipType === 'op' && !intro) intro = rangeOf(entry.interval);
          else if (entry.skipType === 'ed' && !outro) outro = rangeOf(entry.interval);
        }
        if (intro || outro) markers = { intro: intro, outro: outro };
      }
    } catch (_) { /* markers stay optional */ }
    if (answered) skipCache[key] = { markers: markers, at: now() };
    return markers;
  }

  /* Title ids are requested alongside the reader probes. The AniList chain only
   * matters past season 1, so it is requested lazily on that path. */
  function markerPlan(slug, deadline) {
    var ids = titleIds(slug, deadline);
    return {
      ids: ids,
      chain: function (want, d) {
        return ids
          .then(function (found) { return found.mal ? sequelChain(found.mal, want, d) : []; })
          .catch(function () { return []; });
      }
    };
  }

  async function markersFor(plan, seasonId, episode, seasons, deadline) {
    var ids = await plan.ids;
    if (!ids.mal || now() > deadline) return null;
    var ordered = orderedSeasons(seasons);
    var index = seasonIndex(ordered, seasonId);
    if (index < 0) return null;
    /* Season 1 is the MAL entry linked on the title page; AniSkip rejects an
     * episode it does not know, so no AniList round-trip is needed to try. */
    if (index === 0) return skipMarkers(ids.mal, episode, deadline);
    var base = await plan.chain(index + 1, deadline);
    if (!base.length || now() > deadline) return null;
    var mapped = await mappedEpisode(ids, ordered, index, episode, base[0], deadline);
    if (!mapped || now() > deadline) return null;
    return skipMarkers(mapped.mal, mapped.episode, deadline);
  }

  async function extractStreamUrl(episodeHref, lang) {
    var ref = parseRef(episodeHref);
    if (!ref) return streamFail('Mugiwara : identifiant invalide.');
    var tag = laneTag(lang);
    var name = laneName(tag);
    var deadline = now() + 22000;
    if (ref.film) return extractFilmStream(ref, tag, deadline);

    var seasonId = ref.season || '1';
    var episode = Number(ref.episode) > 0 ? Number(ref.episode) : 1;
    var markerDeadline = now() + 2200;

    var page = await fetchText(siteUrl(ref.slug) + '/episodes/saison' + enc(seasonId), HTML_HEADERS, left(deadline, 13000));
    if (page.status === 404) return streamFail('Mugiwara : cette saison n\'existe pas.', tag);
    if (page.status !== 200) return streamFail('Mugiwara : la page de la saison n\'a pas repondu (HTTP ' + page.status + ').', tag);
    var anime = animeOfSeason(page.text);
    if (!anime) return streamFail('Mugiwara : les lecteurs de cette saison sont illisibles.', tag);

    var seasons = Array.isArray(anime.options.saisons) ? anime.options.saisons : [];
    var season = null, i;
    for (i = 0; i < seasons.length; i++) {
      if (seasons[i] && String(seasons[i].id) === String(seasonId)) { season = seasons[i]; break; }
    }
    if (!season) return streamFail('Mugiwara : aucun lecteur pour cette saison.', tag);

    /* Markers are optional and start after the season page, so the players keep
     * the request slots; the result is taken once the stream is resolved. */
    var markerTask = (now() < markerDeadline
      ? markersFor(markerPlan(ref.slug, markerDeadline), seasonId, episode, seasons, markerDeadline)
      : Promise.resolve(null)).catch(function () { return null; });

    /* Serve the language that was asked for; never silently substitute the
     * other audio track (a VF request must not come back as VOSTFR). */
    var keys = languageKeys(season, tag);
    var providers = keys.length ? await laneProviders(season, keys, tag, episode, deadline) : [];

    /* Airing seasons carry no lang rows in the flight payload; their released
     * episodes come from the public episodes-script feed instead. */
    var feedRows = [];
    if (!providers.length) {
      var lecture = anime.options.EPISODES_OPTIONS ? anime.options.EPISODES_OPTIONS.lecture : '';
      feedRows = lecture
        ? await seasonScriptRows(lecture, String(seasonId), tag === 'dub' ? 'vf' : 'vostfr', deadline).catch(function () { return []; })
        : [];
      providers = await probeEmbeds(embedAt(feedRows, episode), tag, deadline);
    }

    if (!providers.length) {
      /* A dubbed simulcast lags the subtitled one, so an episode listed for the
       * season may not exist in the requested language yet. */
      if (feedRows.length && !embedAt(feedRows, episode).length) {
        return streamFail('Mugiwara : cet episode n\'est pas encore disponible en ' + name + '.', tag);
      }
      if (!keys.length) return streamFail('Mugiwara : cette saison n\'a pas de ' + name + '.', tag);
      return streamFail('Mugiwara : aucun lecteur ' + name + ' n\'a fourni de flux pour cet episode.', tag);
    }

    var markers = await markerTask;
    var result = composeStream(tag, providers);
    if (markers && markers.intro) result.intro = markers.intro;
    if (markers && markers.outro) result.outro = markers.outro;
    return result;
  }

  /* -------------------------------------------------------------- discovery */
  var FEEDS = {
    top: { order: 'note', categories: [] },
    catalogue: { order: 'alpha', categories: [] },
    action: { order: 'note', categories: ['Action'] }
  };

  function titleFromSlug(slug) {
    return String(slug || '').split('-').filter(Boolean).map(function (part) {
      return part.charAt(0).toUpperCase() + part.slice(1);
    }).join(' ');
  }

  function firstSeasonImage(anime) {
    var paths = anime && anime.options ? artworkPaths(anime.options) : [];
    return paths.length ? paths[0] : '';
  }

  async function heroCardFrom(slug, item, anime, deadline) {
    var options = (anime && anime.options) || {};
    var dl = deadline || now() + 5000;
    /* Same artwork the selector scored, so the header never swaps a checked
     * season poster for a smaller one from the detail page. The full-size
     * original is preferred: the 1920 variant is the sharpest resized step the
     * static host serves, and several originals are larger. */
    var portrait = (item && item.wallpaper) || firstSeasonImage(anime) || options.affiche || '';
    var image = portrait ? await heroArtUrl(slug, portrait, dl) : '';
    if (!image && options.affiche) image = await heroArtUrl(slug, options.affiche, dl);
    if (!image) return null;
    var poster = assetUrl(slug, portrait, 600) || image;
    var href = siteUrl(slug);
    var card = {
      id: href, href: href, type: 'video',
      title: clean((anime && anime.anime) || (item && item.anime) || titleFromSlug(slug)),
      image: image, poster: poster
    };

    if (anime) {
      if (anime.synopsis) card.description = clean(anime.synopsis);
      var genres = [], themes = [], i;
      var cats = Array.isArray(anime.category) ? anime.category : [];
      for (i = 0; i < cats.length; i++) {
        var g = clean(cats[i]);
        if (g && genres.indexOf(g) === -1) genres.push(g);
      }
      var rawThemes = Array.isArray(anime.themes) ? anime.themes : [];
      for (i = 0; i < rawThemes.length; i++) {
        var t = clean(rawThemes[i]);
        if (t && themes.indexOf(t) === -1) themes.push(t);
      }
      if (genres.length) card.genres = genres;
      if (themes.length) card.themes = themes;
      card.status = anime.airing ? 'En cours' : 'Termine';
      if (anime.type) card.demographic = clean(anime.type);
      var seasons = Array.isArray(options.saisons) ? options.saisons : [];
      if (seasons.length) card.seasons = seasons.length;
      var total = 0;
      for (i = 0; i < seasons.length; i++) {
        var count = num(seasons[i] && seasons[i].episodesCount);
        if (!count && seasons[i] && Array.isArray(seasons[i].episodesName)) count = seasons[i].episodesName.length;
        total += count;
      }
      var filmList = filmOptionsOf(options);
      if (filmList) total += filmList.names.length;
      if (total) card.episodes = total;
    }
    return card;
  }

  /* The home header is a tall portrait frame. A 16:9 key art crop-filled into
   * that frame keeps only a narrow centre slice and looks soft, so the hero
   * uses the portrait season artwork at its largest variant and never sends
   * `backdrop`. The site's own slide is static (it stayed on JoJo for days),
   * so the hero rotates through the best-rated catalogue instead. */
  var HERO_SIZE = 6;
  var HERO_POOL = 16;
  var ART_MIN_BYTES = 160000;
  var HERO_SKIP = {
    'jojos-bizarre-adventure': true,
    'bocchi-the-rock': true,
    'journal-with-witch': true
  };
  /* The best-rated feed is only 20 titles and does not contain every requested
   * header pick, so these are resolved by slug and placed first. */
  var HERO_PICKS = ['bleach', 'the-ramparts-of-ice'];

  async function heroPickItems(deadline) {
    var cards = await Promise.all(HERO_PICKS.map(async function (slug) {
      try {
        var page = await fetchText(siteUrl(slug), HTML_HEADERS, left(deadline, 4000));
        if (page.status !== 200) return null;
        rememberIds(slug, page.text);
        var anime = animeOfDetail(page.text);
        if (!anime) return null;
        var art = await bestArtPath(slug, anime.options, deadline);
        if (!art) return null;
        return {
          slug: slug, anime: clean(anime.anime || '') || titleFromSlug(slug),
          wallpaper: art, _anime: anime
        };
      } catch (_) { return null; }
    }));
    var out = [], i;
    for (i = 0; i < cards.length; i++) if (cards[i]) out.push(cards[i]);
    return out;
  }

  async function headSize(url, timeoutMs) {
    try {
      var res = await fetchv2(url, { 'User-Agent': UA, 'Accept': 'image/webp,image/*,*/*' }, 'HEAD', null, { timeoutMs: timeoutMs });
      var headers = (res && res.headers) || {};
      var len = Number(headers['content-length'] || headers['Content-Length'] || 0);
      return isFinite(len) && len > 0 ? len : 0;
    } catch (_) { return 0; }
  }

  /* Newest season poster that clears the size gate; the heaviest probed one
   * otherwise. One candidate needs no probe, so single-season titles stay fast. */
  async function bestArtPath(slug, options, deadline) {
    var cands = artworkCandidates(options);
    if (!cands.length) return '';
    if (cands.length === 1) return cands[0];
    var probe = cands.slice(0, 6);
    var sizes = await Promise.all(probe.map(function (p) {
      var u = assetUrl(slug, p, 1920);
      return u ? headSize(u, left(deadline, 2200)) : Promise.resolve(0);
    }));
    var fallback = -1, fallbackSize = 0, i;
    for (i = 0; i < sizes.length; i++) {
      if (sizes[i] >= ART_MIN_BYTES) return probe[i];
      if (sizes[i] > fallbackSize) { fallbackSize = sizes[i]; fallback = i; }
    }
    return fallback >= 0 ? probe[fallback] : cands[0];
  }

  async function heroItemsFrom(items, deadline) {
    var picks = await heroPickItems(deadline);
    var pool = [], seen = {}, i;
    for (i = 0; i < picks.length; i++) seen[picks[i].slug] = true;
    for (i = 0; i < (items || []).length && pool.length < HERO_POOL; i++) {
      var it = items[i] || {};
      var slug = String(it.slug || '').trim().toLowerCase();
      if (!slug || seen[slug] || HERO_SKIP[slug]) continue;
      if (!clean(it.anime || '') || (!it.wallpaper && !it.affiche)) continue;
      seen[slug] = true;
      it.slug = slug;
      pool.push(it);
    }
    if (!pool.length && !picks.length) return [];

    /* Source posters range from 300x400 to 2900x4100 and the catalogue exposes
     * no dimensions. The 1920 variant is the gauge: the static host re-encodes
     * it, so its byte size separates 500-600 px posters (30-110 KB; a 600 px
     * JPEG weighs 200 KB as uploaded, so the original is not a safe gauge) from
     * 1000 px and larger ones (169-529 KB). Chunks of six respect the request
     * cap and stop as soon as six good posters are found. */
    var chosen = picks.slice(0, HERO_SIZE), fallback = [];
    for (i = 0; i < pool.length && chosen.length < HERO_SIZE; i += 6) {
      var chunk = pool.slice(i, i + 6);
      var sizes = await Promise.all(chunk.map(function (cand) {
        var url = assetUrl(cand.slug, cand.wallpaper || cand.affiche, 1920);
        return url ? headSize(url, left(deadline, 2500)) : Promise.resolve(0);
      }));
      for (var j = 0; j < chunk.length; j++) {
        if (sizes[j] >= ART_MIN_BYTES) chosen.push(chunk[j]);
        else fallback.push(chunk[j]);
      }
    }
    chosen = chosen.slice(0, HERO_SIZE);
    if (chosen.length < HERO_SIZE) chosen = chosen.concat(fallback).slice(0, HERO_SIZE);

    var cards = await Promise.all(chosen.map(async function (it) {
      var slug = String(it.slug || '').trim().toLowerCase();
      var anime = it._anime || null;
      if (!anime) {
        try {
          var page = await fetchText(siteUrl(slug), HTML_HEADERS, left(deadline, 4500));
          if (page.status === 200) {
            rememberIds(slug, page.text);
            anime = animeOfDetail(page.text);
          }
        } catch (_) { anime = null; }
      }
      return heroCardFrom(slug, it, anime, deadline);
    }));

    var out = [];
    for (i = 0; i < cards.length; i++) if (cards[i]) out.push(cards[i]);
    return out;
  }

  async function heroCard(deadline) {
    var home = await fetchText(SITE + '/', HTML_HEADERS, left(deadline, 3000));
    if (home.status !== 200) return null;
    var raw = jsonAfter(flightText(home.text), '"premiereDiapositive":');
    if (!raw) return null;
    var spot;
    try { spot = JSON.parse(raw); } catch (_) { return null; }
    if (!spot || !spot.slug) return null;

    var anime = null;
    try {
      var detail = await fetchText(siteUrl(spot.slug), HTML_HEADERS, left(deadline, 3000));
      if (detail.status === 200) anime = animeOfDetail(detail.text);
    } catch (_) { anime = null; }
    return heroCardFrom(spot.slug, spot, anime, deadline);
  }

  async function discoveryHome() {
    var deadline = now() + 8200;
    var results = await Promise.all([
      catalogue(baseBody('note'), deadline, 6200).catch(function () { return null; }),
      catalogue(baseBody('alpha'), deadline, 6200).catch(function () { return null; }),
      catalogue(baseBody('note', ['Action']), deadline, 6200).catch(function () { return null; })
    ]);
    var sections = [];

    var heroItems = [];
    if (results[0] && results[0].status === 200 && results[0].data && Array.isArray(results[0].data.animes)) {
      heroItems = await heroItemsFrom(results[0].data.animes, deadline).catch(function () { return []; });
    }
    if (!heroItems.length) {
      var fallback = await heroCard(deadline).catch(function () { return null; });
      if (fallback) heroItems = [fallback];
    }
    if (heroItems.length) sections.push({ id: 'hero', title: 'A la une', style: 'hero', items: heroItems });

    var top = resultCards(results[0], 24);
    if (top.length) sections.push({
      id: 'top', title: 'Les mieux notes', style: 'poster', items: top,
      viewAll: { mode: 'feed', feedId: 'top' }
    });

    var action = resultCards(results[2], 24);
    if (action.length) sections.push({
      id: 'action', title: 'Action les mieux notes', style: 'poster', items: action,
      viewAll: { mode: 'feed', feedId: 'action' }
    });

    var all = resultCards(results[1], 24);
    if (all.length) sections.push({
      id: 'catalogue', title: 'Catalogue A-Z', style: 'poster', items: all,
      viewAll: { mode: 'feed', feedId: 'catalogue' }
    });

    return { sections: sections };
  }

  async function discoveryFeed(feedId, page) {
    var pageNum = Math.max(1, Number(page) || 1);
    var feed = FEEDS[String(feedId == null ? '' : feedId)];
    if (!feed) return { items: [], page: pageNum, hasMore: false };

    var body = baseBody(feed.order, feed.categories);
    body.page = pageNum;
    var r = await catalogue(body, now() + 12000, 11000).catch(function () { return null; });
    if (!r || r.status !== 200 || !r.data) return { items: [], page: pageNum, hasMore: false };

    var pag = r.data.pagination || {};
    var current = num(pag.currentPage) || pageNum;
    var pages = num(pag.totalPages) || 1;
    return {
      items: resultCards(r, 50),
      page: pageNum,
      hasMore: current < Math.min(pages, 200)
    };
  }

  globalThis.searchResults = searchResults;
  globalThis.extractDetails = extractDetails;
  globalThis.extractEpisodes = extractEpisodes;
  globalThis.extractStreamUrl = extractStreamUrl;
  globalThis.discoveryHome = discoveryHome;
  globalThis.discoveryFeed = discoveryFeed;
})();
