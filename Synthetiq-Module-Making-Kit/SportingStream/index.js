/* ============================================================================
 * SPORTINGSTREAM — Synthetiq Player (contract v4, live)
 * ----------------------------------------------------------------------------
 * Live sport: sportingstream.site publishes one public JSON snapshot at
 * /api/public (categories, channels, live streams and a seven-day EPG). Every
 * channel carries a public source (has_url=1); the source is only handed out
 * through the site's own signed flow:
 *   GET /api/stream-token/<channelId>      -> { t }
 *   POST /api/pub-beacon { sid }            -> { ok: true }
 *   GET /api/stream/<channelId>?t=&sid=...  -> { urls: [1-3 HLS routes] }
 * The stream route answers 403 {"error":"adblock_required"} until it sees the
 * session id its own page registered through the beacon, so the module does the
 * same. Returned routes can be the site's player pages (xstream.st), whose
 * signed m3u8 links are read from the page, or northlive proxy playlists that
 * accept a plain browser user agent. The module answers with isLive=true, so the app
 * keeps live-safe playback (no resume, no download, no seek, bounded retry).
 *
 * One card = one channel; an EPG entry gets its own card (href keeps the
 * programme id) so a fiche can describe what is on, while playback always
 * resolves the channel's live source. No auth, token, stats provider, DRM or
 * paywall is bypassed; only the public endpoints the site itself calls.
 * ==========================================================================*/

(function () {
  'use strict';

  var SITE = 'https://sportingstream.site';
  var API = SITE + '/api';
  var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

  var JSON_HEADERS = {
    'User-Agent': UA,
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'fr-FR,fr;q=0.9',
    'Referer': SITE + '/'
  };
  /* northlive's proxy only serves a route when the request looks like a
   * browser <video> request: without sec-fetch-dest: video it answers 403
   * (3 bytes). The site's own page plays it through a <video> tag, so the
   * module sends the same fetch metadata with every stream request. */
  var STREAM_HEADERS = {
    'User-Agent': UA,
    'Accept': '*/*',
    'sec-fetch-dest': 'video',
    'sec-fetch-mode': 'no-cors',
    'sec-fetch-site': 'cross-site'
  };

  /* /api/public is the site's own 30 s snapshot (about 170 KB): eight
   * categories, 31 channels and a seven-day EPG. Home, a fiche and an episode
   * list all read the same snapshot, so it is kept briefly instead of being
   * downloaded three times for one screen. The last snapshot is also kept for
   * minutes as a fallback: the Live tab and the home rows must answer even when
   * the site is slow, rate-limiting or offline. */
  var DATA_TTL = 45000;
  var DATA_FALLBACK_TTL = 10 * 60 * 1000;
  var dataCache = null;
  var dataPending = null;

  /* --------------------------------------------------------------- helpers */
  function now() { return Date.now(); }
  function left(deadline, cap) { return Math.max(600, Math.min(deadline - now(), cap || 10000)); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/<[^>]*>/g, ' ')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Channel and programme names are matched without accents or case so "ligue"
   * finds "Ligue 1" and "c+ sport" finds "CANAL + SPORT". */
  function norm(s) {
    return String(s == null ? '' : s).normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function httpsUrl(u) {
    var s = String(u == null ? '' : u).trim();
    return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
  }

  async function fetchJson(url, deadline, cap) {
    /* maxBytesHint is required: the runtime keeps its own default response cap,
     * and the 172 KB snapshot is above it (live modules must opt in). */
    var res = await fetchv2(url, JSON_HEADERS, 'GET', null, {
      timeoutMs: left(deadline, cap),
      maxBytesHint: 3145728
    });
    var status = num(res && (res.status || res.statusCode));
    var data = null;
    if (res && typeof res.json === 'function') {
      try { data = await res.json(); } catch (_) { data = null; }
    }
    if (data == null && res && res.json != null) data = res.json;
    if (data == null && res && typeof res.body === 'string' && res.body) {
      try { data = JSON.parse(res.body); } catch (_) { data = null; }
    }
    return { status: status, data: data };
  }

  /* The site gates /api/stream behind its anti-adblock session: its page sends
   * POST /api/pub-beacon { sid } once, then adds &sid=<same id> to the stream
   * call. Without that id the route answers 403 {"error":"adblock_required"}
   * and no URL is ever returned. */
  var SESSION_ID = '';

  function sessionId() {
    if (!SESSION_ID) SESSION_ID = 'ss' + Math.random().toString(36).slice(2) + now().toString(36);
    return SESSION_ID;
  }

  async function registerSession(deadline) {
    try {
      await fetchv2(API + '/pub-beacon', {
        'User-Agent': UA,
        'Accept': 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        'Referer': SITE + '/'
      }, 'POST', JSON.stringify({ sid: sessionId() }), {
        timeoutMs: left(deadline, 4000),
        maxBytesHint: 65536
      });
    } catch (_) { /* the stream call reports any real failure */ }
  }

  async function fetchText(url, deadline, cap, maxBytes) {
    var res = await fetchv2(url, JSON_HEADERS, 'GET', null, {
      timeoutMs: left(deadline, cap),
      maxBytesHint: maxBytes || 1048576
    });
    var status = num(res && (res.status || res.statusCode));
    var text = '';
    if (res && typeof res.text === 'function') {
      try { text = await res.text(); } catch (_) { text = ''; }
    }
    if (!text && res && typeof res.body === 'string') text = res.body;
    return { status: status, text: String(text || '') };
  }

  /* Some public sources are the site's player pages (xstream.st) rather than
   * playlists. Each page carries the signed live HLS links it plays near the end
   * of a ~650 KB page, so the read gets a large body cap and a generous timeout;
   * all the mirrors it lists (up to five) are kept so a failing edge can be
   * replaced by the next one. */
  async function pageStreams(pageUrl, deadline) {
    var page = await fetchText(pageUrl, deadline, 10000, 4194304);
    if (page.status !== 200 || !page.text) return [];
    var text = page.text
      .replace(/\\u0026/gi, '&')
      .replace(/\\\//g, '/')
      .replace(/&amp;/gi, '&');
    var out = [], seen = {}, re = /https?:\/\/[^\s"'<>]+?\.m3u8(?:\?[^\s"'<>]*)?/gi, m, u;
    while ((m = re.exec(text)) !== null) {
      u = httpsUrl(m[0]);
      if (u && !seen[u]) { seen[u] = true; out.push(u); }
      if (out.length >= 5) break;
    }
    return out;
  }

  /* A route is only handed to the player when this device can read it: a 403,
   * a 404 or an HTML page is dropped here instead of making the player fail
   * with "Video failed to start". A timeout or a network error is not proof of
   * a dead route, so it is kept as a last-resort candidate. */
  async function checkRoute(url, deadline) {
    try {
      var res = await fetchv2(url, {
        'User-Agent': UA,
        'Accept': '*/*',
        'sec-fetch-dest': 'video',
        'sec-fetch-mode': 'no-cors',
        'sec-fetch-site': 'cross-site',
        'Range': 'bytes=0-2047'
      }, 'GET', null, {
        timeoutMs: left(deadline, 4000),
        maxBytesHint: 65536
      });
      var status = num(res && (res.status || res.statusCode));
      if (status === 200 || status === 206) {
        var text = '';
        if (res && typeof res.text === 'function') {
          try { text = await res.text(); } catch (_) { text = ''; }
        }
        if (!text && res && typeof res.body === 'string') text = res.body;
        if (!text) return 'unknown';
        if (/^\s*#EXTM3U/i.test(text)) return 'ok';
        if (text.charCodeAt(0) === 0x47) return 'ok';
        return 'dead';
      }
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) return 'dead';
      return 'unknown';
    } catch (_) {
      return 'unknown';
    }
  }

  async function publicData(deadline) {
    if (dataCache && now() - dataCache.at < DATA_TTL) return dataCache.data;
    var r = await fetchJson(API + '/public', deadline, 9000);
    if (r.status === 429) throw new Error('SportingStream : le site limite les requetes (HTTP 429). Reessayez dans une minute.');
    if (r.status !== 200 || !r.data || !Array.isArray(r.data.channels)) {
      throw new Error('SportingStream : catalogue indisponible (HTTP ' + (r.status || '?') + ').');
    }
    var data = {
      categories: Array.isArray(r.data.categories) ? r.data.categories : [],
      channels: r.data.channels,
      streams: Array.isArray(r.data.streams) ? r.data.streams : [],
      programs: Array.isArray(r.data.programs) ? r.data.programs : []
    };
    dataCache = { at: now(), data: data };
    return data;
  }

  /* The Live tab must list the channels even when the site is slow, rate-limiting
   * or offline, so the published channel table is kept as a fallback. Only the
   * catalogue is embedded; programmes and stream tokens always come from the
   * site. */
  var STATIC_CHANNELS = [
    [1, 'CANAL FOOT', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/canal-plus-foot-fr.png'],
    [18, 'L1 +', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/ligue-1plus-fr.png'],
    [31, 'L1 + 2', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/ligue-1plus-2-fr.png'],
    [2, 'CANAL + SPORT', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/canal-plus-sport-fr.png'],
    [3, 'CANAL + SPORT 360', 'Sport', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/canal-plus-sport-360-fr.png'],
    [14, 'CANAL +', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/canal-plus-fr.png'],
    [4, 'BEIN SPORT 1', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/bein-sports-1-french-fr.png'],
    [5, 'BEIN SPORT 2', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/bein-sports-2-french-fr.png'],
    [6, 'BEIN SPORT 3', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/bein-sports-3-french-fr.png'],
    [7, 'BEIN SPORT 4', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/world-middle-east/bein-sports/bein-sports-4-mea.png'],
    [8, 'BEIN SPORT 5', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/world-middle-east/bein-sports/bein-sports-5-mea.png'],
    [9, 'BEIN SPORT 6', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/world-middle-east/bein-sports/bein-sports-6-mea.png'],
    [10, 'BEIN SPORT 7', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/world-middle-east/bein-sports/bein-sports-7-mea.png'],
    [11, 'BEIN SPORT 8', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/united-states/bein-sports-8-us.png'],
    [22, 'BEIN SPORT 9', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/international/beinsports/old/stacked/bein-sports-9-int.png'],
    [23, 'BEIN SPORT 10', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/international/beinsports/old/stacked/bein-sports-10-int.png'],
    [12, 'EUROSPORT', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/eurosport-1-fr.png'],
    [13, 'EUROSPORT 2', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/eurosport-2-fr.png'],
    [15, 'RMC SPORT 1', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-sport-1-fr.png'],
    [16, 'RMC SPORT 2', 'Football', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Logo_RMC_Sport_2_2018.svg/3840px-Logo_RMC_Sport_2_2018.svg.png?utm_source=fr.wikipedia.org&utm_campaign=index&utm_content=thumbnail'],
    [26, 'RMC SPORT 3', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-sport-3-fr.png'],
    [27, 'RMC SPORT 4', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-sport-4-fr.png'],
    [28, 'RMC SPORT 5', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-sport-live-5-fr.png'],
    [29, 'RMC SPORT 6', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-sport-live-6-fr.png'],
    [30, 'RMC SPORT 7', 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/rmc-sport-live-7-fr.png'],
    [17, "L'EQUIPE", 'Football', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/lequipe-fr.png'],
    [19, 'AUTOMOTO', 'Moto', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/automoto-la-chaine-fr.png'],
    [20, 'TF1', 'Multisport', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/tf1-fr.png'],
    [21, 'FRANCE 2', 'Multisport', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/france-2-fr.png'],
    [32, 'INFOSPORT+', 'Sport', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/infosport-plus-fr.png'],
    [33, 'EQUIDIA', 'Sport', 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/equidia-fr.png']
  ];

  function staticData() {
    var channels = [], i;
    for (i = 0; i < STATIC_CHANNELS.length; i++) {
      var row = STATIC_CHANNELS[i];
      channels.push({ id: row[0], name: row[1], category: row[2], logo: row[3], has_url: 1, order: i });
    }
    return { categories: [], channels: channels, streams: [], programs: [] };
  }

  /* Last snapshot we hold, whatever its age: a stale channel table and EPG beat
   * an empty screen. */
  function lastData() {
    return dataCache && dataCache.data ? dataCache.data : null;
  }

  /* Refresh started without being awaited, so a caller that already has a
   * snapshot answers at once instead of waiting for the site. It also runs
   * after a failed fetch, so the next visit gets the full channel and
   * programme table without the user pulling to refresh. */
  function refreshData() {
    if (dataPending) return;
    if (dataCache && now() - dataCache.at < DATA_TTL) return;
    dataPending = publicData(now() + 8000)
      .catch(function () { return null; })
      .then(function () { dataPending = null; });
  }

  function freshData() {
    if (!dataCache) return null;
    return now() - dataCache.at < DATA_FALLBACK_TTL ? dataCache.data : null;
  }

  async function dataOrStatic(deadline) {
    try {
      var data = await publicData(deadline);
      if (data && Array.isArray(data.channels) && data.channels.length) return data;
    } catch (_) { /* site slow, rate-limited or offline: keep what we have */ }
    return lastData() || staticData();
  }

  /* Home rows and the Live tab are opened again while the site is still busy
   * with the stream session, and the app gives those two screens a short
   * budget. They therefore wait at most QUICK_WAIT_MS for the snapshot and
   * answer from memory or from the published channel table otherwise, while a
   * refresh keeps running for the next call. The cap stays under a second on
   * purpose: a screen that answers late is shown empty by the app after a live
   * playback, and a channel row is better than no screen at all. Search and
   * fiche keep the long budget they are given. */
  var QUICK_WAIT_MS = 600;

  async function quickData() {
    var data = freshData();
    if (data) {
      refreshData();
      return data;
    }
    var value = await dataOrStatic(now() + QUICK_WAIT_MS);
    refreshData();
    return value;
  }

  /* ------------------------------------------------------------ identities */
  /* Accepted: sportingstream:<channelId>, sportingstream:<channelId>:p<programId>,
   * ch/<channelId>[/p<programId>], a site hash (#ch-<id>), a plain channel id,
   * or a channel name. The app resolves ids against config.baseUrl before some
   * handlers, so any https://host/ prefix is stripped first. */
  function parseRef(input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return null;
    var s = raw.replace(/^https?:\/\/[^/]+\/?/i, '');
    var m = s.match(/^(?:sportingstream:|(?:ch|channel)[-_/]?)?(\d+)(?::p(\d+)|[\/]p(\d+))?\/?$/i);
    if (m) return { id: num(m[1]), programId: num(m[2] || m[3]) };
    m = s.match(/^#?(?:ch|channel)[-/_]?(\d+)\/?$/i);
    if (m) return { id: num(m[1]), programId: 0 };
    return { name: raw, id: 0, programId: 0 };
  }

  function channelById(data, id) {
    var list = data.channels, i;
    for (i = 0; i < list.length; i++) if (num(list[i].id) === id) return list[i];
    return null;
  }

  function channelByName(data, name) {
    var list = data.channels, i, want = norm(name);
    for (i = 0; i < list.length; i++) if (norm(list[i].name) === want) return list[i];
    return null;
  }

  function channelOf(data, ref) {
    if (ref.id) return channelById(data, ref.id);
    return channelByName(data, ref.name);
  }

  /* ---------------------------------------------------------------- schedule */
  function localDate(dateStr, timeStr) {
    var d = String(dateStr == null ? '' : dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!d) return null;
    var t = String(timeStr == null ? '' : timeStr).match(/^(\d{2}):(\d{2})$/);
    return new Date(num(d[1]), num(d[2]) - 1, num(d[3]), t ? num(t[1]) : 0, t ? num(t[2]) : 0, 0);
  }

  function rangeOf(p) {
    var start = localDate(p && p.date, p && p.start);
    if (!start) return { start: null, end: null };
    var end = localDate(p.date, p.end || '23:59');
    if (p.end && p.start && end <= start) end = new Date(end.getTime() + 86400000);
    return { start: start, end: end };
  }

  function isLiveNow(p, at) {
    var r = rangeOf(p);
    return !!(r.start && at >= r.start && at < r.end);
  }

  function dayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }

  /* Day label only; the hour comes from timeRangeOf so callers never repeat it. */
  function whenLabel(p, at) {
    var r = rangeOf(p);
    if (!r.start) return '';
    if (at >= r.start && at < r.end) return 'En direct';
    var diff = r.start - at;
    if (diff <= 0) return 'Termine';
    if (diff < 3600000) return 'Dans ' + Math.max(1, Math.round(diff / 60000)) + ' min';
    var days = Math.round((dayStart(r.start) - dayStart(at)) / 86400000);
    if (days <= 0) return "Aujourd'hui";
    if (days === 1) return 'Demain';
    var dd = String(r.start.getDate()); if (dd.length < 2) dd = '0' + dd;
    var mm = String(r.start.getMonth() + 1); if (mm.length < 2) mm = '0' + mm;
    return dd + '/' + mm;
  }

  function whenTimeOf(p, at) {
    var day = whenLabel(p, at);
    var time = timeRangeOf(p);
    return (day + ' ' + time).trim();
  }

  function timeRangeOf(p) {
    var s = clean(p && p.start), e = clean(p && p.end);
    if (!s) return '';
    return s + (e ? '-' + e : '');
  }

  /* Channel EPG: entries are kept in their published order only after sorting
   * by start, because the feed groups them per programme rather than per day. */
  function programsOf(data, ch) {
    var out = [], i, p;
    for (i = 0; i < data.programs.length; i++) {
      p = data.programs[i];
      if (p && norm(p.channel) === norm(ch.name)) out.push(p);
    }
    out.sort(function (a, b) {
      var ra = rangeOf(a).start, rb = rangeOf(b).start;
      return (ra ? ra.getTime() : 0) - (rb ? rb.getTime() : 0);
    });
    return out;
  }

  function liveProgramOf(list, at) {
    var i;
    for (i = 0; i < list.length; i++) if (isLiveNow(list[i], at)) return list[i];
    return null;
  }

  function upcomingOf(list, at, limit) {
    var out = [], i;
    for (i = 0; i < list.length && out.length < limit; i++) {
      var r = rangeOf(list[i]);
      if (r.start && r.start > at) out.push(list[i]);
    }
    return out;
  }

  function liveStreamOf(data, ch) {
    var i, p;
    for (i = 0; i < data.streams.length; i++) {
      p = data.streams[i];
      if (p && p.live && p.channel && norm(p.channel) === norm(ch.name)) return p;
    }
    return null;
  }

  /* ------------------------------------------------------------------ cards */
  function channelHref(ch) { return 'sportingstream:' + num(ch.id); }
  function programHref(ch, p) { return 'sportingstream:' + num(ch.id) + ':p' + num(p.id); }

  function channelCard(ch, at, live) {
    var href = channelHref(ch);
    var card = {
      id: href, href: href, type: 'video',
      title: clean(ch.name),
      image: httpsUrl(ch.logo), poster: httpsUrl(ch.logo)
    };
    if (!card.image) delete card.image;
    if (!card.poster) delete card.poster;
    var category = clean(ch.category);
    if (category) card.genres = [category];
    if (live) {
      card.description = 'En direct : ' + clean(live.title) +
        (timeRangeOf(live) ? ' (' + timeRangeOf(live) + ')' : '') +
        (category ? ' - ' + category : '');
    } else if (category) {
      card.description = category;
    }
    return card;
  }

  function programCard(ch, p, at) {
    var href = programHref(ch, p);
    var logo = httpsUrl(ch.logo);
    var card = {
      id: href, href: href, type: 'video',
      title: clean(p.title) || clean(ch.name)
    };
    if (logo) { card.image = logo; card.poster = logo; }
    var sport = clean(p.sport) || clean(ch.category);
    if (sport) card.genres = [sport];
    var bits = [clean(ch.name)];
    if (whenTimeOf(p, at)) bits.push(whenTimeOf(p, at));
    card.description = bits.join(' - ');
    return card;
  }

  function channelsSorted(data) {
    return data.channels.slice().sort(function (a, b) {
      var d = num(a.order) - num(b.order);
      return d || clean(a.name).localeCompare(clean(b.name));
    });
  }

  /* ---------------------------------------------------------------- live tab */
  /* The app's Live tab loads modules that declare
   * config.capabilities.live_discovery_v1 by calling liveHome(). One item is
   * one channel; the app opens it through extractDetails/extractEpisodes with
   * the same id, and playback stays on extractStreamUrl. One payload carries
   * the channels first, then the dated events of the next 48 h. */
  function liveItemsOf(data, at) {
    var channels = channelsSorted(data);
    var items = [], i, ch, logo;
    for (i = 0; i < channels.length; i++) {
      ch = channels[i];
      logo = httpsUrl(ch.logo);
      var item = {
        id: channelHref(ch),
        title: clean(ch.name),
        category: clean(ch.category) || 'Sport',
        kind: 'channel',
        language: 'Français',
        status: 'unknown'
      };
      if (logo) item.imageUrl = logo;
      items.push(item);
    }

    /* Schedule tab: the site publishes a seven-day guide. The app accepts
     * up to 1000 entries mixing channels and events, so the next 48 hours are
     * offered as events (ISO start, sorted) and open the channel's live feed. */
    var horizon = at.getTime() + 48 * 3600000;
    var upcoming = [], p, c, r;
    for (i = 0; i < data.programs.length; i++) {
      p = data.programs[i];
      c = p ? channelByName(data, p.channel) : null;
      if (!c) continue;
      r = rangeOf(p);
      if (!r.start || r.start <= at || r.start.getTime() > horizon) continue;
      upcoming.push({ channel: c, program: p, start: r.start });
    }
    upcoming.sort(function (a, b) { return a.start.getTime() - b.start.getTime(); });
    for (i = 0; i < upcoming.length && i < 36; i++) {
      var entry = upcoming[i];
      var eventLogo = httpsUrl(entry.channel.logo);
      var ev = {
        id: programHref(entry.channel, entry.program),
        title: clean(entry.program.title) || clean(entry.channel.name),
        category: clean(entry.program.sport) || clean(entry.channel.category) || 'Sport',
        kind: 'event',
        language: 'Français',
        status: 'upcoming',
        startsAt: entry.start.toISOString()
      };
      if (eventLogo) ev.imageUrl = eventLogo;
      items.push(ev);
    }
    return items;
  }

  /* The Live tab is opened again the moment the player closes, while the site
   * may still be busy with stream tokens or rate-limiting. A snapshot we hold
   * answers at once and a refresh runs behind it; a cold tab asks the site for
   * at most 3.5 s and then falls back to the last snapshot or the published
   * channel table. The tab must never answer with an empty list. */
  async function liveHome() {
    var data;
    try { data = await quickData(); } catch (_) { data = lastData() || staticData(); }
    var items = [];
    try { items = liveItemsOf(data, new Date()); } catch (_) { items = []; }
    if (!items.length) items = liveItemsOf(staticData(), new Date());
    return { items: items };
  }

  function withChannels(data) {
    var out = [], i, p, ch;
    for (i = 0; i < data.streams.length; i++) {
      p = data.streams[i];
      ch = p && p.live && p.channel ? channelByName(data, p.channel) : null;
      if (ch) out.push({ channel: ch, program: p });
    }
    for (i = 0; i < data.programs.length; i++) {
      p = data.programs[i];
      ch = p ? channelByName(data, p.channel) : null;
      if (ch) out.push({ channel: ch, program: p });
    }
    return out;
  }

  /* ----------------------------------------------------------------- search */
  async function searchResults(query) {
    var deadline = now() + 15000;
    var data = await publicData(deadline);
    var term = norm(clean(query));
    var out = [], seen = {}, i, ch, list = [];

    if (!term) {
      list = channelsSorted(data).map(function (c) { return channelCard(c, new Date(), null); });
      return list.slice(0, 24);
    }

    /* Channels whose name matches come first. */
    var channels = channelsSorted(data);
    for (i = 0; i < channels.length && out.length < 24; i++) {
      ch = channels[i];
      if (norm(ch.name).indexOf(term) === -1) continue;
      var at = new Date();
      var live = liveProgramOf(programsOf(data, ch), at);
      out.push(channelCard(ch, at, live));
      seen[channelHref(ch)] = true;
    }

    /* Then EPG entries whose title or sport matches; a channel-name match is
     * already covered by the channel card above. Live rows come first. */
    var entries = withChannels(data).filter(function (e) {
      return norm(e.program.title).indexOf(term) !== -1 ||
        norm(e.program.sport).indexOf(term) !== -1;
    });
    entries.sort(function (a, b) {
      var la = isLiveNow(a.program, new Date()) ? 0 : 1;
      var lb = isLiveNow(b.program, new Date()) ? 0 : 1;
      if (la !== lb) return la - lb;
      var ra = rangeOf(a.program).start, rb = rangeOf(b.program).start;
      return (ra ? ra.getTime() : 0) - (rb ? rb.getTime() : 0);
    });
    var cardAt = new Date();
    for (i = 0; i < entries.length && out.length < 24; i++) {
      var href = programHref(entries[i].channel, entries[i].program);
      if (seen[href]) continue;
      seen[href] = true;
      out.push(programCard(entries[i].channel, entries[i].program, cardAt));
    }
    return out;
  }

  /* ---------------------------------------------------------------- details */
  async function extractDetails(urlOrId) {
    var ref = parseRef(urlOrId);
    if (!ref || (!ref.id && !ref.name)) throw new Error('SportingStream : identifiant invalide.');
    var deadline = now() + 15000;
    var data = await dataOrStatic(deadline);
    var ch = channelOf(data, ref);
    if (!ch) throw new Error('SportingStream : chaine inconnue.');
    var at = new Date();
    var programs = programsOf(data, ch);
    var live = liveProgramOf(programs, at);
    var soon = upcomingOf(programs, at, 4);
    var category = clean(ch.category);
    var logo = httpsUrl(ch.logo);

    if (ref.programId) {
      var picked = null, i;
      for (i = 0; i < programs.length; i++) if (num(programs[i].id) === ref.programId) picked = programs[i];
      if (picked) {
        var when = whenTimeOf(picked, at);
        var lines = [
          when,
          clean(ch.name) + (category ? ' (' + category + ')' : ''),
          clean(picked.sport) && norm(picked.sport) !== norm(category) ? 'Sport : ' + clean(picked.sport) + '.' : '',
          'Le lecteur ouvre le direct de la chaine.'
        ];
        var out = {
          id: programHref(ch, picked), href: programHref(ch, picked),
          url: SITE, type: 'video',
          title: clean(picked.title) || clean(ch.name),
          description: lines.filter(Boolean).join(' '),
          status: isLiveNow(picked, at) ? 'En direct' : 'A venir'
        };
        if (logo) { out.image = logo; out.poster = logo; }
        if (clean(picked.sport) || category) out.genres = [clean(picked.sport) || category];
        return out;
      }
    }

    var liveStream = liveStreamOf(data, ch);
    var desc = ['Chaine sportive en direct sur SportingStream' + (category ? ' (rubrique ' + category + ')' : '') + '.'];
    if (live) desc.push('En direct maintenant : ' + clean(live.title) + (timeRangeOf(live) ? ' (' + timeRangeOf(live) + ')' : '') + '.');
    else if (liveStream) desc.push('En direct maintenant : ' + clean(liveStream.title) + '.');
    if (soon.length) {
      desc.push('A suivre : ' + soon.map(function (p) {
        return whenTimeOf(p, at) + ' ' + clean(p.title);
      }).join(' ; ') + '.');
    } else if (!live && !liveStream) {
      desc.push('Aucun programme annonce pour cette chaine.');
    }

    var details = {
      id: channelHref(ch), href: channelHref(ch), url: SITE, type: 'video',
      title: clean(ch.name),
      description: desc.join(' '),
      status: num(ch.has_url) ? 'En direct' : 'Hors antenne'
    };
    if (logo) { details.image = logo; details.poster = logo; }
    if (category) details.genres = [category];
    return details;
  }

  /* --------------------------------------------------------------- episodes */
  async function extractEpisodes(seriesId) {
    var ref = parseRef(seriesId);
    if (!ref || (!ref.id && !ref.name)) throw new Error('SportingStream : identifiant invalide.');
    var data = await dataOrStatic(now() + 15000);
    var ch = channelOf(data, ref);
    if (!ch) throw new Error('SportingStream : chaine inconnue.');
    var at = new Date();
    var programs = programsOf(data, ch);
    var live = liveProgramOf(programs, at);
    var logo = httpsUrl(ch.logo);

    var out = [{
      id: channelHref(ch),
      href: channelHref(ch),
      seriesId: channelHref(ch),
      number: 1,
      episodeNumber: 1,
      title: (live ? 'En direct : ' : 'Direct : ') + clean(live ? live.title : ch.name)
    }];
    if (logo) out[0].image = logo;

    /* The rest of the day is a guide: each row opens the same live channel, so
     * the title carries the hour instead of pretending to be a replay. */
    var soon = upcomingOf(programs, at, 24).filter(function (p) {
      var r = rangeOf(p);
      return r.start && dayStart(r.start) === dayStart(at);
    }).slice(0, 6);
    var i;
    for (i = 0; i < soon.length; i++) {
      var entry = {
        id: programHref(ch, soon[i]),
        href: programHref(ch, soon[i]),
        seriesId: channelHref(ch),
        number: i + 2,
        episodeNumber: i + 2,
        title: (clean(soon[i].start) || '') + ' - ' + (clean(soon[i].title) || clean(ch.name))
      };
      if (logo) entry.image = logo;
      out.push(entry);
    }
    return out;
  }

  /* -------------------------------------------------------------- streaming */
  async function extractStreamUrl(episodeHref) {
    var ref = parseRef(episodeHref);
    if (!ref || (!ref.id && !ref.name)) throw new Error('SportingStream : identifiant invalide.');
    var deadline = now() + 16000;

    /* The id is already in the href of every card this module hands out, so
     * playback asks the site only for the token and the routes. A name without
     * an id (typed by hand) is resolved against the snapshot first. */
    var id = ref.id;
    if (!id) {
      var data = await publicData(deadline);
      var ch = channelOf(data, ref);
      if (!ch) throw new Error('SportingStream : chaine inconnue.');
      id = num(ch.id);
    }
    if (!id) throw new Error('SportingStream : identifiant invalide.');

    /* The site's own flow: register the session id, ask for a short-lived
     * token, then read the routes with that id. Nothing is cached here. */
    await registerSession(deadline);

    var token = await fetchJson(API + '/stream-token/' + id, deadline, 6000);
    if (token.status === 429) throw new Error('SportingStream : le site limite les requetes (HTTP 429). Reessayez dans une minute.');
    var t = token.status === 200 && token.data && token.data.t ? String(token.data.t) : '';
    if (!t) throw new Error('SportingStream : aucune source disponible pour cette chaine (HTTP ' + (token.status || '?') + ').');

    var streamUrl = API + '/stream/' + id + '?t=' + encodeURIComponent(t) + '&sid=' + encodeURIComponent(sessionId());
    var stream = await fetchJson(streamUrl, deadline, 8000);
    if (stream.status === 403 && stream.data && stream.data.error === 'adblock_required') {
      /* A stale session id is the only recoverable 403: register it again. */
      await registerSession(deadline);
      stream = await fetchJson(streamUrl, deadline, 8000);
    }

    var raw = stream.status === 200 && stream.data && Array.isArray(stream.data.urls) ? stream.data.urls : [];
    var fresh = [], direct = [], seen = {}, i, j, u, list;
    for (i = 0; i < raw.length; i++) {
      u = httpsUrl(raw[i]);
      if (!u || seen[u]) continue;
      seen[u] = true;
      if (/\.m3u8(\?|#|$)/i.test(u) || /northlive\.lol\/api\/tv_proxy\.php/i.test(u)) {
        direct.push(u);
        continue;
      }
      /* A player page: keep the fresh playlists it publishes, never the HTML. */
      try { list = await pageStreams(u, deadline); } catch (_) { list = []; }
      for (j = 0; j < list.length; j++) {
        if (fresh.indexOf(list[j]) === -1) fresh.push(list[j]);
      }
    }

    /* Player-page links are signed at play time, so they come first. Every
     * route is then checked from this device: dead routes (stale northlive
     * tokens answer 403) are dropped before the player ever sees them. */
    var pool = fresh.concat(direct);
    var urls = [], fallback = [], state;
    for (i = 0; i < pool.length && urls.length < 3; i++) {
      state = await checkRoute(pool[i], deadline);
      if (state === 'ok') urls.push(pool[i]);
      else if (state === 'unknown') fallback.push(pool[i]);
    }
    for (i = 0; i < fallback.length && urls.length < 3; i++) {
      if (urls.indexOf(fallback[i]) === -1) urls.push(fallback[i]);
    }
    if (!urls.length && stream.status === 403 && stream.data && stream.data.error === 'adblock_required') {
      throw new Error('SportingStream : le site a refuse la session anti-adblock, aucune source pour cette chaine.');
    }
    if (!urls.length) throw new Error('SportingStream : aucune source lisible pour cette chaine (les routes du site refusent la lecture).');

    var streams = [];
    for (i = 0; i < urls.length; i++) {
      streams.push(urls.length > 1 ? 'Source ' + (i + 1) : 'Direct');
      streams.push(urls[i]);
    }
    return {
      url: urls[0],
      type: 'hls',
      streams: streams,
      streamType: 'hls',
      isLive: true,
      provider: 'SportingStream',
      headers: STREAM_HEADERS
    };
  }

  /* -------------------------------------------------------------- discovery */
  function soonEntries(data, at, hours) {
    var out = [], i, p, ch, r;
    for (i = 0; i < data.programs.length; i++) {
      p = data.programs[i];
      ch = p ? channelByName(data, p.channel) : null;
      if (!ch) continue;
      r = rangeOf(p);
      if (!r.start || r.start <= at) continue;
      if (r.start - at > hours * 3600000) continue;
      out.push({ channel: ch, program: p });
    }
    out.sort(function (a, b) {
      return rangeOf(a.program).start.getTime() - rangeOf(b.program).start.getTime();
    });
    return out;
  }

  function liveEntries(data, at) {
    var found = [], seen = {}, i, p, ch;
    for (i = 0; i < data.programs.length; i++) {
      p = data.programs[i];
      ch = p ? channelByName(data, p.channel) : null;
      if (ch && isLiveNow(p, at)) found.push({ channel: ch, program: p });
    }
    /* The EPG often lists concurrent rows for one channel (an NBA night on
     * beIN 1). One live row per channel keeps the home row readable. */
    found.sort(function (a, b) {
      return rangeOf(a.program).start.getTime() - rangeOf(b.program).start.getTime();
    });
    var out = [];
    for (i = 0; i < found.length; i++) {
      var key = String(num(found[i].channel.id));
      if (seen[key]) continue;
      seen[key] = true;
      out.push(found[i]);
    }
    return out;
  }

  /* Last resort home: the published channel table as one row, so the module
   * never answers a blank home. */
  function staticSections(at) {
    var channels = channelsSorted(staticData());
    return [{
      id: 'channels',
      title: 'Toutes les chaines',
      style: 'landscape',
      items: channels.slice(0, 30).map(function (c) { return channelCard(c, at, null); }),
      viewAll: { mode: 'feed', feedId: 'channels' }
    }];
  }

  async function discoveryHome() {
    var at = new Date();
    var sections = [];
    try { sections = await discoverySections(at); } catch (_) { sections = []; }
    if (!sections.length) sections = staticSections(at);
    return { sections: sections };
  }

  async function discoverySections(at) {
    var deadline = now() + QUICK_WAIT_MS;
    var data = await quickData();
    var sections = [], i;

    var live = liveEntries(data, at);
    if (live.length) {
      sections.push({
        id: 'live',
        title: 'En direct maintenant',
        style: 'landscape',
        items: live.slice(0, 12).map(function (e) { return programCard(e.channel, e.program, at); }),
        viewAll: { mode: 'feed', feedId: 'live' }
      });
    }

    var soon = soonEntries(data, at, 24);
    if (soon.length) {
      sections.push({
        id: 'soon',
        title: 'Programmes des prochaines 24 h',
        style: 'landscape',
        items: soon.slice(0, 12).map(function (e) { return programCard(e.channel, e.program, at); }),
        viewAll: { mode: 'feed', feedId: 'soon' }
      });
    }

    /* One row per channel category the site publishes, in its own order. */
    var categories = data.categories.slice().sort(function (a, b) { return num(a.order) - num(b.order); });
    var channels = channelsSorted(data);
    for (i = 0; i < categories.length && sections.length < 8; i++) {
      var cat = clean(categories[i].name);
      if (!cat) continue;
      var row = channels.filter(function (c) { return norm(c.category) === norm(cat); });
      if (!row.length) continue;
      sections.push({
        id: 'cat-' + String(categories[i].id || i + 1),
        title: clean(categories[i].label) || cat,
        style: 'landscape',
        items: row.slice(0, 12).map(function (c) {
          return channelCard(c, at, liveProgramOf(programsOf(data, c), at));
        }),
        viewAll: { mode: 'feed', feedId: 'cat-' + String(categories[i].id || i + 1) }
      });
    }

    sections.push({
      id: 'channels',
      title: 'Toutes les chaines',
      style: 'landscape',
      items: channels.slice(0, 30).map(function (c) {
        return channelCard(c, at, liveProgramOf(programsOf(data, c), at));
      }),
      viewAll: { mode: 'feed', feedId: 'channels' }
    });

    return sections.slice(0, 10);
  }

  async function discoveryFeed(feedId, page) {
    var deadline = now() + 9000;
    var data = await dataOrStatic(deadline);
    var at = new Date();
    var pageNum = Math.max(1, Math.floor(num(page) || 1));
    var id = String(feedId == null ? '' : feedId);
    var cards = [], i;

    if (id === 'live') {
      cards = liveEntries(data, at).map(function (e) { return programCard(e.channel, e.program, at); });
    } else if (id === 'soon') {
      cards = soonEntries(data, at, 24).map(function (e) { return programCard(e.channel, e.program, at); });
    } else if (/^cat-\d+$/.test(id)) {
      var catId = num(id.slice(4));
      var cat = null;
      for (i = 0; i < data.categories.length; i++) if (num(data.categories[i].id) === catId) cat = data.categories[i];
      if (!cat) return { items: [], page: pageNum, hasMore: false };
      var row = channelsSorted(data).filter(function (c) { return norm(c.category) === norm(cat.name); });
      cards = row.map(function (c) { return channelCard(c, at, liveProgramOf(programsOf(data, c), at)); });
    } else {
      cards = channelsSorted(data).map(function (c) {
        return channelCard(c, at, liveProgramOf(programsOf(data, c), at));
      });
    }

    var size = 24;
    var startAt = (pageNum - 1) * size;
    return {
      items: cards.slice(startAt, startAt + size),
      page: pageNum,
      hasMore: startAt + size < cards.length
    };
  }

  /* ------------------------------------------------ optional live match data */
  /* No licensed statistics provider is involved, so no liveEvent is exposed and
   * extractLiveEvent is deliberately absent. */

  globalThis.liveHome = liveHome;
  globalThis.searchResults = searchResults;
  globalThis.extractDetails = extractDetails;
  globalThis.extractEpisodes = extractEpisodes;
  globalThis.extractStreamUrl = extractStreamUrl;
  globalThis.discoveryHome = discoveryHome;
  globalThis.discoveryFeed = discoveryFeed;
})();
