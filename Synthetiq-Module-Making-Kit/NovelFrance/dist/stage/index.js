(function () {
  'use strict';

  var SITE = 'https://novelfrance.fr';
  var SEARCH_PAGE_SIZE = 24;
  var CHAPTER_PAGE_SIZE = 100;
  var CHAPTER_BATCH_SIZE = 3;
  var MAX_CHAPTER_PAGES = 1000;
  var MAX_JSON_BYTES = 2097152;
  var MAX_CHAPTER_TEXT_BYTES = 4194304;
  var PROMO_PARAGRAPH = /améliorez votre expérience de lecture en supprimant les publicités/i;

  var EXPLICIT_TITLE_TERMS = [
    'hentai', 'nsfw', 'porn', 'porno', 'pornography', 'pornographie',
    'pornographic', 'pornographique', 'xxx', 'erotica', 'erotic', 'erotique',
    'smut', 'incest', 'inceste', 'rape', 'viol', 'bestiality', 'bestialite',
    'explicit', 'explicite', 'adult only', 'adults only', '18+', '18 +',
    'contenu sexuel explicite', 'sexe explicite', 'sexuellement explicite',
    'sexual explicit'
  ];
  var EXPLICIT_METADATA_NAMES = {};
  EXPLICIT_TITLE_TERMS.forEach(function (term) {
    EXPLICIT_METADATA_NAMES[normalizeExplicit(term)] = true;
  });

  function headers() {
    return {
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'fr-FR,fr;q=0.9',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
      'Referer': SITE + '/'
    };
  }

  function clean(value) {
    return String(value == null ? '' : value)
      .replace(/<br\s*\/?\s*>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&amp;/gi, '&')
      .replace(/\r\n?/g, '\n')
      .trim();
  }

  function inline(value) {
    if (value && typeof value === 'object') {
      return inline(value.name || value.title || '');
    }
    return clean(value).replace(/\s+/g, ' ').trim();
  }

  function finiteNumber(value) {
    if (value == null || value === '') return null;
    var number = Number(value);
    return isFinite(number) ? number : null;
  }

  function normalizePage(page) {
    var number = Number(page);
    if (!isFinite(number) || number < 1) return 1;
    return Math.max(1, Math.floor(number));
  }

  function normalizeExplicit(value) {
    var text = inline(value).toLowerCase();
    if (typeof text.normalize === 'function') {
      text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return text.replace(/[^a-z0-9+]+/g, ' ').trim();
  }

  function hasExplicitTitleTerm(value) {
    var normalized = normalizeExplicit(value);
    if (!normalized) return false;
    var padded = ' ' + normalized + ' ';
    for (var i = 0; i < EXPLICIT_TITLE_TERMS.length; i++) {
      if (padded.indexOf(' ' + normalizeExplicit(EXPLICIT_TITLE_TERMS[i]) + ' ') !== -1) {
        return true;
      }
    }
    return false;
  }

  function isExplicitMetadataName(value) {
    var normalized = normalizeExplicit(value);
    return !!normalized && Object.prototype.hasOwnProperty.call(EXPLICIT_METADATA_NAMES, normalized);
  }

  function metadataNames(value) {
    var list = Array.isArray(value) ? value : [];
    var names = [];
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      var name = inline(typeof entry === 'string' ? entry : (entry && (entry.name || entry.title)));
      if (!name || seen[name]) continue;
      seen[name] = true;
      names.push(name);
    }
    return names;
  }

  function isUnsafeNovel(item) {
    if (!item || hasExplicitTitleTerm(item.title)) return true;
    var names = metadataNames(item.genres).concat(metadataNames(item.tags));
    for (var i = 0; i < names.length; i++) {
      if (isExplicitMetadataName(names[i])) return true;
    }
    return false;
  }

  function absoluteImage(value) {
    var raw = inline(value);
    if (!raw || /^(data|javascript):/i.test(raw)) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^\/\//.test(raw)) return 'https:' + raw;
    return SITE + (raw.charAt(0) === '/' ? '' : '/') + raw;
  }

  function decodeSegment(value) {
    try {
      return decodeURIComponent(value);
    } catch (_) {
      return value;
    }
  }

  function pathSegments(href) {
    var value = inline(href);
    if (!value) return [];
    value = value.replace(/^https?:\/\/[^/?#]+/i, '');
    value = value.replace(/^\/\/[^/?#]+/, '');
    value = value.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
    if (!value) return [];
    var parts = value.split('/');
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i] || parts[i] === '.') continue;
      var segment = decodeSegment(parts[i]);
      if (segment) out.push(segment);
    }
    return out;
  }

  function novelSlugFromHref(href) {
    var parts = pathSegments(href);
    if (parts[0] === 'api' && parts[1] === 'novels') return parts[2] || '';
    if (parts[0] === 'novel' || parts[0] === 'novels') return parts[1] || '';
    if (parts.length === 1) return parts[0];
    return '';
  }

  function chapterReferenceFromHref(href) {
    var parts = pathSegments(href);
    if (parts[0] === 'api' && parts[1] === 'chapters') {
      return { novelSlug: parts[2] || '', chapterSlug: parts[3] || '' };
    }
    if (parts[0] === 'novel') {
      return { novelSlug: parts[1] || '', chapterSlug: parts[2] || '' };
    }
    if (parts.length >= 2) {
      return { novelSlug: parts[0], chapterSlug: parts[1] };
    }
    return { novelSlug: '', chapterSlug: parts[0] || '' };
  }

  function novelHref(slug) {
    return SITE + '/novel/' + encodeURIComponent(slug);
  }

  function chapterHref(novelSlug, chapterSlug) {
    return SITE + '/novel/' + encodeURIComponent(novelSlug) + '/' + encodeURIComponent(chapterSlug);
  }

  function statusOf(response) {
    return Number(response && (response.status || response.statusCode)) || 0;
  }

  async function readJson(response) {
    if (!response) return null;
    var data = null;
    if (typeof response.json === 'function') {
      try { data = await response.json(); } catch (_) { data = null; }
    } else if (response.json != null) {
      try { data = await response.json; } catch (_) { data = null; }
    }
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch (_) { data = null; }
    }
    if (data != null) return data;

    var body = response.body;
    if (typeof body === 'string' && body.trim()) {
      try { return JSON.parse(body); } catch (_) {}
    } else if (body != null && typeof body === 'object') {
      return body;
    }

    var text = null;
    if (typeof response.text === 'function') {
      try { text = await response.text(); } catch (_) {}
    } else if (typeof response.text === 'string') {
      text = response.text;
    }
    if (typeof text === 'string' && text.trim()) {
      try { return JSON.parse(text); } catch (_) {}
    }
    return null;
  }

  async function requestJson(url, timeoutMs, maxBytesHint) {
    var response = await fetchv2(url, headers(), 'GET', null, {
      timeoutMs: timeoutMs,
      maxBytesHint: maxBytesHint
    });
    if (!response) throw new Error('Aucune réponse de NovelFrance.');
    if (response.error) throw new Error('Erreur NovelFrance : ' + response.error);
    var status = statusOf(response);
    if (response.ok === false || (status && (status < 200 || status >= 300))) {
      throw new Error('NovelFrance a répondu avec le statut HTTP ' + (status || 'inconnu') + '.');
    }
    var data = await readJson(response);
    if (data == null) throw new Error('Réponse JSON invalide ou vide de NovelFrance.');
    return data;
  }

  function toCard(item) {
    if (!item || isUnsafeNovel(item)) return null;
    var slug = inline(item.slug);
    var title = inline(item.title);
    if (!slug || !title) return null;
    return {
      href: novelHref(slug),
      title: title,
      image: absoluteImage(item.coverImage)
    };
  }

  async function searchPage(query, page, timeoutMs) {
    var pageNumber = normalizePage(page);
    var term = String(query == null ? '' : query).trim();
    var skip = (pageNumber - 1) * SEARCH_PAGE_SIZE;
    var url = SITE + '/api/search?q=' + encodeURIComponent(term)
      + '&skip=' + skip + '&take=' + SEARCH_PAGE_SIZE;
    var data = await requestJson(url, timeoutMs, MAX_JSON_BYTES);
    var novels = data && Array.isArray(data.novels) ? data.novels.slice(0, SEARCH_PAGE_SIZE) : [];
    var items = [];
    for (var i = 0; i < novels.length; i++) {
      var card = toCard(novels[i]);
      if (card) items.push(card);
    }
    var total = finiteNumber(data && data.total);
    var hasMore;
    if (data && typeof data.hasMore === 'boolean') {
      hasMore = data.hasMore;
    } else if (total != null) {
      hasMore = skip + novels.length < total;
    } else {
      hasMore = novels.length === SEARCH_PAGE_SIZE;
    }
    return { items: items, page: pageNumber, hasMore: hasMore };
  }

  globalThis.searchResults = async function (query, page) {
    var result = await searchPage(query, page, 20000);
    return result.items;
  };

  globalThis.extractDetails = async function (href) {
    var slug = novelSlugFromHref(href);
    if (!slug) throw new Error('Impossible de déterminer le roman dans : ' + inline(href));
    var data = await requestJson(
      SITE + '/api/novels/' + encodeURIComponent(slug),
      20000,
      MAX_JSON_BYTES
    );
    var novel = data && data.novel && typeof data.novel === 'object' ? data.novel : data;
    if (!novel || typeof novel !== 'object') throw new Error('Fiche du roman introuvable.');
    if (isUnsafeNovel(novel)) throw new Error('Ce roman explicite n’est pas disponible.');
    var chapterCount = novel._count && finiteNumber(novel._count.chapters);
    return {
      href: novelHref(slug),
      title: inline(novel.title),
      description: inline(novel.description),
      image: absoluteImage(novel.coverImage),
      author: inline(novel.author),
      translator: inline(novel.translatorName),
      status: inline(novel.status),
      genres: metadataNames(novel.genres),
      tags: metadataNames(novel.tags),
      year: finiteNumber(novel.year) == null ? inline(novel.year) : finiteNumber(novel.year),
      rating: finiteNumber(novel.rating) == null ? inline(novel.rating) : finiteNumber(novel.rating),
      type: inline(novel.type),
      chapterCount: chapterCount == null ? '' : chapterCount
    };
  };

  function isLockedChapter(chapter, now) {
    if (!chapter || chapter.isPremium !== true) return false;
    if (chapter.freeAt == null || chapter.freeAt === '') return true;
    var freeAt = Date.parse(String(chapter.freeAt));
    return !isFinite(freeAt) || freeAt > now;
  }

  function chapterNumber(chapter) {
    var number = finiteNumber(chapter && chapter.chapterNumber);
    if (number != null) return number;
    var match = inline(chapter && chapter.slug).match(/(\d+(?:[.,]\d+)?)/);
    if (!match) return null;
    return Number(match[1].replace(',', '.'));
  }

  async function chapterBatch(novelSlug, offsets) {
    var requests = [];
    for (var i = 0; i < offsets.length; i++) {
      var url = SITE + '/api/chapters/' + encodeURIComponent(novelSlug)
        + '?skip=' + offsets[i] + '&take=' + CHAPTER_PAGE_SIZE + '&order=asc';
      requests.push(requestJson(url, 15000, MAX_JSON_BYTES));
    }
    return Promise.all(requests);
  }

  globalThis.extractChapters = async function (href) {
    var slug = novelSlugFromHref(href);
    if (!slug) throw new Error('Impossible de déterminer le roman dans : ' + inline(href));

    var collected = [];
    var total = null;
    var nextSkip = 0;
    var hasMore = true;
    var pagesFetched = 0;

    while (hasMore) {
      if (pagesFetched >= MAX_CHAPTER_PAGES) {
        throw new Error('Pagination des chapitres trop volumineuse ; liste interrompue par sécurité.');
      }
      var offsets = [];
      for (var i = 0; i < CHAPTER_BATCH_SIZE; i++) {
        var offset = nextSkip + i * CHAPTER_PAGE_SIZE;
        if (total != null && offset >= total) break;
        offsets.push(offset);
      }
      if (!offsets.length) {
        hasMore = false;
        break;
      }

      var batch = await chapterBatch(slug, offsets);
      var rawCount = 0;
      for (var b = 0; b < batch.length; b++) {
        var data = batch[b];
        var chapters = data && Array.isArray(data.chapters) ? data.chapters : [];
        rawCount += chapters.length;
        for (var c = 0; c < chapters.length; c++) collected.push(chapters[c]);
        var pageTotal = finiteNumber(data && data.total);
        if (pageTotal != null && pageTotal >= 0) {
          total = total == null ? pageTotal : Math.max(total, pageTotal);
        }
      }

      var last = batch[batch.length - 1];
      var lastChapters = last && Array.isArray(last.chapters) ? last.chapters : [];
      nextSkip += offsets.length * CHAPTER_PAGE_SIZE;
      pagesFetched += offsets.length;

      if (!rawCount) {
        if (total != null && nextSkip < total) {
          throw new Error('La liste des chapitres est incomplète : une page est vide.');
        }
        hasMore = false;
      } else if (total != null && nextSkip >= total) {
        hasMore = false;
      } else if (last && typeof last.hasMore === 'boolean') {
        hasMore = last.hasMore;
      } else {
        hasMore = lastChapters.length === CHAPTER_PAGE_SIZE;
      }
    }

    var now = Date.now();
    var records = [];
    var seen = {};
    for (var j = 0; j < collected.length; j++) {
      var chapter = collected[j];
      var chapterSlug = inline(chapter && chapter.slug);
      var number = chapterNumber(chapter);
      if (!chapterSlug || number == null) continue;
      var href = chapterHref(slug, chapterSlug);
      if (seen[href]) continue;
      seen[href] = true;
      if (isLockedChapter(chapter, now)) continue;
      records.push({ chapter: chapter, number: number, href: href, order: j });
    }

    records.sort(function (a, b) {
      return (a.number - b.number) || (a.order - b.order);
    });

    var out = [];
    for (var k = 0; k < records.length; k++) {
      var record = records[k];
      var heading = 'Chapitre ' + record.number;
      var chapterTitle = inline(record.chapter.title);
      if (chapterTitle && normalizeExplicit(chapterTitle).indexOf('chapitre') !== 0) {
        heading += ' : ' + chapterTitle;
      }
      out.push({ number: record.number, title: heading, href: record.href });
    }
    return out;
  };

  globalThis.extractText = async function (href) {
    var reference = chapterReferenceFromHref(href);
    if (!reference.novelSlug || !reference.chapterSlug) {
      throw new Error('Lien de chapitre invalide : ' + inline(href));
    }
    var data = await requestJson(
      SITE + '/api/chapters/' + encodeURIComponent(reference.novelSlug)
        + '/' + encodeURIComponent(reference.chapterSlug),
      25000,
      MAX_CHAPTER_TEXT_BYTES
    );
    var chapter = data && data.chapter && typeof data.chapter === 'object' ? data.chapter : data;
    if (!chapter || typeof chapter !== 'object') throw new Error('Chapitre introuvable.');
    if (chapter.novel && isUnsafeNovel(chapter.novel)) {
      throw new Error('Ce roman explicite n’est pas disponible.');
    }
    if (isLockedChapter(chapter, Date.now())) {
      throw new Error("Ce chapitre est verrouillé : il est réservé aux abonnés et sa lecture gratuite n'est pas encore disponible.");
    }

    var paragraphs = Array.isArray(chapter.paragraphs) ? chapter.paragraphs.slice() : [];
    paragraphs.sort(function (a, b) {
      var ai = finiteNumber(a && a.index);
      var bi = finiteNumber(b && b.index);
      if (ai == null && bi == null) return 0;
      if (ai == null) return 1;
      if (bi == null) return -1;
      return ai - bi;
    });

    var text = [];
    for (var i = 0; i < paragraphs.length; i++) {
      var paragraph = inline(paragraphs[i] && paragraphs[i].content);
      if (!paragraph || PROMO_PARAGRAPH.test(paragraph)) continue;
      text.push(paragraph);
    }
    if (!text.length) throw new Error('Aucun texte de chapitre accessible ne peut être lu.');
    return text.join('\n\n');
  };

  // Compatibility for hosts that still use the episode handler name for readers.
  globalThis.extractEpisodes = globalThis.extractChapters;

  globalThis.discoveryHome = async function () {
    var catalogue = await searchPage('', 1, 7000);
    if (!catalogue.items.length) {
      throw new Error('Le catalogue NovelFrance ne contient aucun titre affichable.');
    }
    return {
      sections: [{
        id: 'catalogue',
        title: 'Catalogue',
        style: 'poster',
        items: catalogue.items.slice(0, 24),
        viewAll: { mode: 'feed', feedId: 'catalogue' }
      }]
    };
  };

  globalThis.discoveryFeed = async function (feedId, page) {
    var pageNumber = normalizePage(page);
    if (inline(feedId).toLowerCase() !== 'catalogue') {
      return { items: [], page: pageNumber, hasMore: false };
    }
    // Home seeds source page 1, so View All starts at page 2 without duplicates.
    var catalogue = await searchPage('', pageNumber + 1, 8500);
    return { items: catalogue.items, page: pageNumber, hasMore: catalogue.hasMore };
  };
})();
