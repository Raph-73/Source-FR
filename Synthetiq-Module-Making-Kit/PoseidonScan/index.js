const BASE_URL = 'https://poseidon-scans.net';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const SERIES_CACHE = Object.create(null);
const UNSAFE_TERMS = [
  'hentai', 'nsfw', 'porn', 'xxx', 'erotica', 'ecchi', 'incest',
  'sexual assault', 'rape', 'adult only'
];

function clean(value) {
  return value == null ? '' : String(value).trim();
}

function absolute(raw) {
  const value = clean(raw);
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('//')) return 'https:' + value;
  return BASE_URL + (value.startsWith('/') ? value : '/' + value);
}

function coverUrl(item) {
  if (!item) return '';
  if (item.coverUrl) return absolute(item.coverUrl);
  if (item.slug) return BASE_URL + '/api/covers/' + encodeURIComponent(item.slug);
  const raw = clean(item.coverImage).split(/[?#]/)[0];
  if (!raw) return '';
  if (/^\/?storage\/covers\//i.test(raw)) {
    return BASE_URL + '/api/covers/' + raw.split('/').pop();
  }
  return absolute(raw);
}

function unsafeText(value) {
  const text = clean(value).toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  return UNSAFE_TERMS.some(term => text.includes(term));
}

function unsafeItem(item) {
  if (!item || item.isExplicit === true) return true;
  const names = [item.title, item.alternativeNames, item.alternativeTitles];
  const categories = Array.isArray(item.categories) ? item.categories : [];
  const genres = Array.isArray(item.genres) ? item.genres : [];
  for (const entry of categories.concat(genres)) names.push(entry && entry.name ? entry.name : entry);
  return names.some(unsafeText);
}

function headers(json) {
  return {
    'Accept': json ? 'application/json' : 'text/html,application/xhtml+xml,*/*',
    'User-Agent': USER_AGENT,
    'Referer': BASE_URL + '/',
    'Origin': BASE_URL
  };
}

async function fetchJson(url) {
  const response = await fetchv2(url, headers(true), 'GET', null, {
    timeoutMs: 30000,
    maxBytesHint: 1048576
  });
  if (!response || response.error) throw new Error('Poseidon: réponse JSON indisponible');
  if (response.status && (response.status < 200 || response.status >= 300)) {
    throw new Error('Poseidon: HTTP ' + response.status);
  }
  if (typeof response.json === 'function') {
    try { return await response.json(); } catch (_) {}
  } else if (response.json != null) {
    return response.json;
  }
  if (!response.body && typeof response.text === 'function') {
    try {
      const text = await response.text();
      if (text) return JSON.parse(text);
    } catch (_) {}
  }
  if (!response.body) throw new Error('Poseidon: réponse JSON vide');
  return JSON.parse(response.body);
}

async function fetchHtml(url) {
  const response = await fetchv2(url, headers(false), 'GET', null, {
    timeoutMs: 30000,
    maxBytesHint: 4194304
  });
  if (!response || response.error) throw new Error('Poseidon: page indisponible');
  if (response.status && (response.status < 200 || response.status >= 300)) {
    throw new Error('Poseidon: HTTP ' + response.status);
  }
  if (!response.body) throw new Error('Poseidon: page vide');
  return response.body;
}

function unescapeRsc(html) {
  return html.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

function balancedValue(text, start, open, close) {
  if (start < 0) throw new Error('Poseidon: données embarquées absentes');
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return text.slice(start, i + 1);
  }
  throw new Error('Poseidon: données embarquées incomplètes');
}

function valueAfter(text, marker, open, close) {
  const markerIndex = text.indexOf(marker);
  if (markerIndex < 0) throw new Error('Poseidon: bloc ' + marker + ' absent');
  return balancedValue(text, text.indexOf(open, markerIndex + marker.length), open, close);
}

function jsonLdSeries(html) {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let match;
  while ((match = re.exec(html))) {
    try {
      const data = JSON.parse(match[1]);
      if (data && data['@type'] === 'ComicSeries') return data;
    } catch (_) {}
  }
  return null;
}

function parseSeries(html) {
  const text = unescapeRsc(html);
  const manga = JSON.parse(valueAfter(text, '"manga":', '{', '}'));
  if (!manga || !Array.isArray(manga.chapters)) throw new Error('Poseidon: fiche invalide');
  if (unsafeItem(manga)) throw new Error('Poseidon: ce titre explicite n’est pas disponible');
  const ld = jsonLdSeries(html);
  const description = ld && clean(ld.description) ? ld.description : clean(manga.description);
  return { manga: manga, description: description === '$1d' ? '' : description };
}

async function getSeries(slug) {
  const now = Date.now();
  const cached = SERIES_CACHE[slug];
  if (cached && now - cached.at < 300000) return cached.data;
  const data = parseSeries(await fetchHtml(BASE_URL + '/serie/' + encodeURIComponent(slug)));
  SERIES_CACHE[slug] = { at: now, data: data };
  const keys = Object.keys(SERIES_CACHE);
  if (keys.length > 8) delete SERIES_CACHE[keys[0]];
  return data;
}

function seriesSlug(input) {
  let value = clean(input).split(/[?#]/)[0];
  value = value.replace(/^https?:\/\/[^/]+/i, '');
  const match = value.match(/(?:^|\/)serie\/([^/]+)/i);
  if (match) return decodeURIComponent(match[1]);
  if (/^[a-z0-9][a-z0-9-]*$/i.test(value)) return value;
  throw new Error('Poseidon: URL de série invalide');
}

function toCard(item) {
  if (!item || !item.slug || !clean(item.title) || unsafeItem(item)) return null;
  return {
    href: BASE_URL + '/serie/' + encodeURIComponent(item.slug),
    title: clean(item.title),
    image: coverUrl(item),
    type: clean(item.type)
  };
}

function dedupeCards(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const card = toCard(item) || (item && item.href && item.title ? {
      href: clean(item.href),
      title: clean(item.title),
      image: clean(item.image),
      type: clean(item.type)
    } : null);
    if (!card || seen.has(card.href)) continue;
    seen.add(card.href);
    out.push(card);
  }
  return out;
}

async function catalogPage(page) {
  const data = await fetchJson(BASE_URL + '/api/search?q=&page=' + page);
  return {
    items: dedupeCards(Array.isArray(data.mangas) ? data.mangas : []),
    pages: Number(data.pages) || 0,
    total: Number(data.total) || 0
  };
}

globalThis.searchResults = async function searchResults(query, page) {
  const pageNumber = Math.max(1, Number(page) || 1);
  const data = await fetchJson(
    BASE_URL + '/api/search?q=' + encodeURIComponent(clean(query)) + '&page=' + pageNumber
  );
  return dedupeCards(Array.isArray(data.mangas) ? data.mangas : []);
};

globalThis.extractDetails = async function extractDetails(href) {
  const slug = seriesSlug(href);
  const data = await getSeries(slug);
  const manga = data.manga;
  const people = [];
  if (clean(manga.author)) people.push('Auteur: ' + clean(manga.author));
  if (clean(manga.artist) && clean(manga.artist) !== clean(manga.author)) {
    people.push('Artiste: ' + clean(manga.artist));
  }
  return {
    title: clean(manga.title),
    description: data.description,
    image: coverUrl(manga),
    author: people.join('\n'),
    status: clean(manga.status),
    genres: (manga.categories || []).map(entry => clean(entry && entry.name)).filter(Boolean),
    year: manga.releaseYear || null,
    rating: manga.rating == null ? null : manga.rating,
    type: clean(manga.type),
    href: BASE_URL + '/serie/' + encodeURIComponent(slug)
  };
};

function chapterIsFree(chapter) {
  if (!chapter || chapter.isPremium !== true) return true;
  const until = clean(chapter.premiumUntil).replace(/^\$D/, '');
  const time = Date.parse(until);
  return Number.isFinite(time) && time <= Date.now();
}

globalThis.extractChapters = async function extractChapters(href) {
  const slug = seriesSlug(href);
  const data = await getSeries(slug);
  const chapters = data.manga.chapters
    .filter(chapter => chapterIsFree(chapter))
    .slice()
    .sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0));
  return chapters.map(chapter => {
    const number = Number(chapter.number);
    const label = chapter.isVolume ? 'Volume' : 'Chapitre';
    return {
      number: number,
      title: label + ' ' + number + (clean(chapter.title) ? ' — ' + clean(chapter.title) : ''),
      href: BASE_URL + '/serie/' + encodeURIComponent(slug) + '/chapter/' + encodeURIComponent(String(number))
    };
  });
};

globalThis.extractEpisodes = async function extractEpisodes(href) {
  return globalThis.extractChapters(href);
};

globalThis.extractImages = async function extractImages(href) {
  let value = clean(href).split(/[?#]/)[0].replace(/^https?:\/\/[^/]+/i, '');
  const match = value.match(/(?:^|\/)serie\/([^/]+)\/chapter\/([^/]+)/i);
  if (!match) throw new Error('Poseidon: URL de chapitre invalide');
  const slug = decodeURIComponent(match[1]);
  const number = decodeURIComponent(match[2]);
  const html = await fetchHtml(
    BASE_URL + '/serie/' + encodeURIComponent(slug) + '/chapter/' + encodeURIComponent(number)
  );
  const text = unescapeRsc(html);
  const chapter = JSON.parse(valueAfter(text, '"currentChapter":', '{', '}'));
  if (!chapterIsFree(chapter)) throw new Error('Poseidon: ce chapitre premium est encore verrouillé');
  const initialIndex = text.indexOf('"initialData":');
  if (initialIndex < 0) throw new Error('Poseidon: images du chapitre absentes');
  const images = JSON.parse(valueAfter(text.slice(initialIndex), '"images":', '[', ']'));
  const seen = new Set();
  const out = [];
  for (const image of images) {
    const url = absolute(image && image.originalUrl);
    if (!/^https:\/\/poseidon-scans\.net\/api\/chapters\//i.test(url)) continue;
    if (/\.(?:gif|svg)(?:[?#]|$)/i.test(url) || seen.has(url)) continue;
    seen.add(url);
    out.push({ url: url, order: Number(image.order) || 0 });
  }
  out.sort((a, b) => a.order - b.order);
  if (!out.length) throw new Error('Poseidon: aucune page exploitable');
  return out.map(image => image.url);
};

globalThis.extractStreamUrl = async function extractStreamUrl() {
  return null;
};

globalThis.discoveryHome = async function discoveryHome() {
  const pages = await Promise.all([catalogPage(1), catalogPage(2)]);
  const items = dedupeCards(pages[0].items.concat(pages[1].items));
  if (!items.length) throw new Error('Poseidon: catalogue vide');
  return {
    sections: [{
      id: 'latest',
      title: 'Dernières sorties',
      style: 'poster',
      items: items,
      viewAll: { mode: 'feed', feedId: 'poseidon-all' }
    }]
  };
};

globalThis.discoveryFeed = async function discoveryFeed(feedId, page) {
  const pageNumber = Math.max(1, Number(page) || 1);
  if (clean(feedId) !== 'poseidon-all') return { items: [], page: pageNumber, hasMore: false };
  const first = pageNumber * 2 + 1;
  const pages = await Promise.all([catalogPage(first), catalogPage(first + 1)]);
  const items = dedupeCards(pages[0].items.concat(pages[1].items));
  const lastPage = Math.max(pages[0].pages, pages[1].pages);
  return { items: items, page: pageNumber, hasMore: first + 1 < lastPage };
};
