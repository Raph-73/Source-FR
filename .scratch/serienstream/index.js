(() => {
  'use strict';
  const SITE = 'https://serienstream.to';
  const MAX_SEASONS = 32;
  const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

  function text(value) {
    return String(value || '').replace(/<[^>]*>/g, ' ')
      .replace(/&amp;/g, '&').replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
      .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n) => {
        const code = n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : Number(n);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
      }).replace(/\s+/g, ' ').trim();
  }

  function attr(tag, name) {
    const m = String(tag).match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(["\\x27])([\\s\\S]*?)\\1', 'i'));
    return m ? text(m[2]) : '';
  }

  function absolute(path) {
    const s = text(path);
    if (/^https:\/\//i.test(s)) return s;
    if (/^\/(?!\/)/.test(s)) return SITE + s;
    return '';
  }

  function seriesPath(input) {
    let s = String(input || '').trim();
    if (/^https?:\/\//i.test(s)) {
      if (!/^https:\/\/serienstream\.to\//i.test(s)) throw new Error('SERIENSTREAM_INVALID_ORIGIN');
      s = s.slice(SITE.length);
    }
    if (/^serie\//i.test(s)) s = '/' + s;
    else if (/^[a-z0-9-]+$/i.test(s)) s = '/serie/' + s;
    if (/^\/[a-z0-9-]+$/i.test(s)) s = '/serie' + s;
    const m = s.match(/^\/serie\/([a-z0-9-]+)(?:\/(?:staffel-\d+)(?:\/episode-\d+)?)?\/?$/i);
    if (!m) throw new Error('SERIENSTREAM_INVALID_SERIES');
    return '/serie/' + m[1];
  }

  async function request(url, options) {
    const settings = options || {};
    const headers = Object.assign({
      'User-Agent': UA,
      Accept: settings.accept || 'text/html',
      'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8'
    }, settings.headers || {});
    if (settings.referer) headers.Referer = settings.referer;
    const response = await fetchv2(url, headers, settings.method || 'GET', settings.body || null,
      settings.followRedirects === false ? { followRedirects: false } : undefined);
    return response || null;
  }

  async function bodyOf(response) {
    if (!response) return '';
    if (typeof response.text === 'function') {
      try { const value = await response.text(); if (typeof value === 'string') return value; } catch (_) {}
    }
    if (typeof response.body === 'string') return response.body;
    return '';
  }

  async function get(path) {
    const url = absolute(path);
    if (!url) throw new Error('SERIENSTREAM_INVALID_URL');
    const response = await request(url);
    const body = await bodyOf(response);
    if (!response || response.ok === false || Number(response.status) >= 400 || !body) {
      throw new Error('SERIENSTREAM_HTTP_' + Number(response && response.status || 0));
    }
    if (!/<html\b/i.test(body)) throw new Error('SERIENSTREAM_EXPECTED_HTML');
    return body;
  }

  function cards(html) {
    const out = [], seen = Object.create(null);
    const re = /<a\b([^>]*\bhref=["']\/serie\/[a-z0-9-]+["'][^>]*)>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(html))) {
      const path = attr(m[1], 'href');
      const imageTag = (m[2].match(/<img\b[^>]*>/i) || [])[0];
      if (!imageTag) continue;
      const image = absolute(attr(imageTag, 'data-src')) || absolute(attr(imageTag, 'src'));
      const title = attr(imageTag, 'alt');
      if (!title || !image || seen[path]) continue;
      seen[path] = true;
      out.push({ id: SITE + path, href: SITE + path, title, image, type: 'tv' });
    }
    return out;
  }

  function seasonNumbers(html, path) {
    const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped + '/staffel-(\\d+)(?=["\\x27/?#])', 'g');
    const found = [], seen = Object.create(null);
    let m;
    while ((m = re.exec(html))) {
      const n = Number(m[1]);
      if (!seen[n]) { seen[n] = true; found.push(n); }
    }
    if (found.length > MAX_SEASONS) throw new Error('SERIENSTREAM_SEASON_LIMIT');
    return found.sort((a, b) => a - b);
  }

  function details(html, path) {
    const title = text((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]);
    if (!title) throw new Error('SERIENSTREAM_DETAILS_UNAVAILABLE');
    const description = text((html.match(/<span\b[^>]*class=["'][^"']*description-text[^"']*["'][^>]*>([\s\S]*?)<\/span>/i) || [])[1]);
    const cover = (html.match(/<img\b[^>]*(?:data-src|src)=["']\/media\/images\/channel\/[^>]+>/i) || [])[0] || '';
    return { id: SITE + path, href: SITE + path, url: SITE + path, title, description,
      image: absolute(attr(cover, 'data-src')) || absolute(attr(cover, 'src')),
      seasonNumbers: seasonNumbers(html, path), type: 'tv' };
  }

  function episodes(html, path, season) {
    const out = [], seen = Object.create(null);
    const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
    for (const row of rows) {
      const link = (row.match(/\/serie\/[a-z0-9-]+\/staffel-\d+\/episode-\d+/i) || [])[0];
      if (!link || link.indexOf(path + '/staffel-' + season + '/') !== 0 || seen[link]) continue;
      seen[link] = true;
      const number = Number((link.match(/episode-(\d+)$/) || [])[1]);
      const de = /(?:svg-flag-german(?=\s|["'])|#icon-flag-german["'])/.test(row);
      const en = /(?:svg-flag-english(?=\s|["'])|#icon-flag-english["'])/.test(row);
      const title = text((row.match(/<strong\b[^>]*>([\s\S]*?)<\/strong>/i) || [])[1]) || 'Episode ' + number;
      out.push({ number, season, title: 'S' + season + 'E' + number + ' - ' + title,
        href: SITE + link, subAvailable: false, dubAvailable: de,
        audioLanguages: [de ? 'de' : '', en ? 'en' : ''].filter(Boolean) });
    }
    return out.sort((a, b) => a.number - b.number);
  }

  // --- Altcha proof of work -------------------------------------------------
  // The gate hands the altitude challenge; solving it is a plain SHA-256 search.

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function sha256Bytes(bytes) {
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const length = bytes.length;
    const blockCount = ((length + 9 + 63) >> 6);
    const padded = new Uint8Array(blockCount << 6);
    padded.set(bytes);
    padded[length] = 0x80;
    const bitLength = length * 8;
    padded[padded.length - 4] = (bitLength >>> 24) & 0xff;
    padded[padded.length - 3] = (bitLength >>> 16) & 0xff;
    padded[padded.length - 2] = (bitLength >>> 8) & 0xff;
    padded[padded.length - 1] = bitLength & 0xff;
    const w = new Uint32Array(64);
    for (let offset = 0; offset < padded.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const j = offset + (i << 2);
        w[i] = (padded[j] << 24) | (padded[j + 1] << 16) | (padded[j + 2] << 8) | padded[j + 3];
      }
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], b = w[i - 2];
        const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    const out = new Uint8Array(32);
    for (let i = 0; i < 8; i++) {
      out[i * 4] = (h[i] >>> 24) & 0xff;
      out[i * 4 + 1] = (h[i] >>> 16) & 0xff;
      out[i * 4 + 2] = (h[i] >>> 8) & 0xff;
      out[i * 4 + 3] = h[i] & 0xff;
    }
    return out;
  }

  function toHex(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return out;
  }

  function bytesOf(value) {
    const s = String(value);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
    return out;
  }

  function solveChallenge(challenge) {
    const salt = String(challenge.salt || '');
    const target = String(challenge.challenge || '').toLowerCase();
    const max = Number(challenge.maxnumber) || 100000;
    for (let n = 0; n <= max; n++) {
      if (toHex(sha256Bytes(bytesOf(salt + n))) === target) return n;
    }
    throw new Error('SERIENSTREAM_ALTCHA_UNSOLVED');
  }

  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function base64Encode(value) {
    const bytes = bytesOf(value);
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
      const triple = (a << 16) | ((b || 0) << 8) | (c || 0);
      out += B64[(triple >> 18) & 63] + B64[(triple >> 12) & 63];
      out += b === undefined ? '=' : B64[(triple >> 6) & 63];
      out += c === undefined ? '=' : B64[triple & 63];
    }
    return out;
  }

  function base64Decode(value) {
    const clean = String(value).replace(/[^A-Za-z0-9+/]/g, '');
    const out = [];
    for (let i = 0; i < clean.length; i += 4) {
      const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) |
        ((B64.indexOf(clean[i + 2]) & 63) << 6) | (B64.indexOf(clean[i + 3]) & 63);
      out.push((n >> 16) & 0xff);
      if (clean[i + 2] !== undefined) out.push((n >> 8) & 0xff);
      if (clean[i + 3] !== undefined) out.push(n & 0xff);
    }
    let s = '';
    for (let i = 0; i < out.length; i++) s += String.fromCharCode(out[i]);
    return s;
  }

  // --- VOE player payload ---------------------------------------------------
  // The embed ships its config as a rot13 + marker + base64 + shift + reverse
  // chain. Decoding it is arithmetic, not a protection.

  function decodeVoePacked(packed) {
    let step = String(packed).replace(/[a-zA-Z]/g, ch => {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCharCode(((code - 65 + 13) % 26) + 65);
      if (code >= 97 && code <= 122) return String.fromCharCode(((code - 97 + 13) % 26) + 97);
      return ch;
    });
    ['@$', '^^', '~@', '%?', '*~', '!!', '#&'].forEach(token => {
      step = step.split(token).join('_');
    });
    const inner = base64Decode(step.split('_').join(''));
    let shifted = '';
    for (let i = 0; i < inner.length; i++) shifted += String.fromCharCode(inner.charCodeAt(i) - 3);
    return JSON.parse(base64Decode(shifted.split('').reverse().join('')));
  }

  function formBody(pairs) {
    return Object.keys(pairs).map(key =>
      encodeURIComponent(key) + '=' + encodeURIComponent(pairs[key] === undefined ? '' : pairs[key])).join('&');
  }

  function tracks(html) {
    const out = [];
    const re = /<h5\b[^>]*>([\s\S]*?)<\/h5>[\s\S]*?data-play-url=["']([^"']+)["']/gi;
    let m;
    while ((m = re.exec(html))) out.push({ label: text(m[1]), url: m[2] });
    return out;
  }

  async function gate(path, playPath) {
    const page = await get(path);
    const csrf = (page.match(/name=["']_token["']\s+value=["']([^"']+)/i) || [])[1];
    if (!csrf || !playPath) throw new Error('SERIENSTREAM_GATE_MISSING');
    const tier = (page.match(/data-redirect-gate-tier=["']([a-z_]+)["']/i) || [])[1] || '';
    if (tier && tier.indexOf('altcha') < 0) throw new Error('SERIENSTREAM_GATE_' + tier.toUpperCase());

    const bridge = await bodyOf(await request(absolute(playPath), { referer: SITE + path }));
    const token = (bridge.match(/var\s+t\s*=\s*"([^"]+)"/) || [])[1];
    if (!token) throw new Error('SERIENSTREAM_GATE_TOKEN_MISSING');

    const challengeText = await bodyOf(await request(SITE + '/api/inline/verify-init', {
      accept: 'application/json', referer: SITE + path, headers: { 'X-Requested-With': 'XMLHttpRequest' }
    }));
    let challenge;
    try { challenge = JSON.parse(challengeText); } catch (_) { challenge = null; }
    if (!challenge || !challenge.challenge) throw new Error('SERIENSTREAM_ALTCHA_MISSING');
    const number = solveChallenge(challenge);
    const payload = base64Encode(JSON.stringify({
      algorithm: challenge.algorithm, challenge: challenge.challenge, number,
      salt: challenge.salt, signature: challenge.signature
    }));

    const response = await request(SITE + '/r', {
      method: 'POST',
      referer: SITE + path,
      accept: 'text/html',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: formBody({ _token: csrf, t: token, altcha: payload, 'cf-turnstile-response': '' }),
      followRedirects: false
    });
    const status = Number(response && response.status);
    const html = await bodyOf(response);
    const location = response && response.headers && (response.headers.location || response.headers.Location);
    if (status >= 300 && status < 400 && location) return absolute(location) || location;
    const refresh = (html.match(/url='([^']+)'/i) || [])[1];
    if (refresh) return refresh;
    if (status === 419) throw new Error('SERIENSTREAM_GATE_EXPIRED');
    if (status === 400 || /nicht geklappt/i.test(html)) throw new Error('SERIENSTREAM_GATE_ALTCHA_REJECTED');
    throw new Error('SERIENSTREAM_GATE_HTTP_' + status);
  }

  function hosterName(url) {
    if (/voe\.sx|caseyseemavoid|cloudwindow/i.test(url)) return 'voe';
    if (/vidoza/i.test(url)) return 'vidoza';
    if (/streamtape/i.test(url)) return 'streamtape';
    return '';
  }

  async function resolveVoe(url) {
    const cookies = Object.create(null);
    const collect = response => {
      const raw = response && response.headers && (response.headers['set-cookie'] || response.headers['Set-Cookie']);
      if (!raw) return;
      String(raw).split(/,(?=\s*[A-Za-z0-9_]+=)/).forEach(line => {
        const pair = line.split(';')[0];
        const index = pair.indexOf('=');
        if (index > 0) cookies[pair.slice(0, index).trim()] = pair.slice(index + 1).trim();
      });
    };
    const load = async target => {
      const response = await request(target, { referer: referer });
      collect(response);
      const html = await bodyOf(response);
      if (!html) throw new Error('SERIENSTREAM_VOE_EMPTY');
      return html;
    };
    let referer = url;
    let embed = await load(url);
    const hop = (embed.match(/location\.href\s*=\s*'([^']+)'/i) || [])[1];
    if (hop && hop !== url) { referer = hop; embed = await load(hop); }
    const packed = (embed.match(/<script type="application\/json">\s*(\[[\s\S]*?\])\s*<\/script>/i) || [])[1];
    if (!packed) throw new Error('SERIENSTREAM_VOE_PAYLOAD_MISSING');
    let data;
    try { data = decodeVoePacked(JSON.parse(packed).join('')); } catch (_) { throw new Error('SERIENSTREAM_VOE_DECODE_FAILED'); }
    if (!data || typeof data.source !== 'string') throw new Error('SERIENSTREAM_VOE_SOURCE_MISSING');
    const headers = { Referer: referer, Origin: new URL(referer).origin };
    const cookie = Object.keys(cookies).map(key => key + '=' + cookies[key]).join('; ');
    if (cookie) headers.Cookie = cookie;
    return { url: data.source, kind: 'hls', headers };
  }

  async function resolveHoster(url) {
    const name = hosterName(url);
    if (name === 'voe') return resolveVoe(url);
    const html = await get(url);
    const direct = (html.match(/src:\s*["'](https?:[^"']+\.(?:mp4|m3u8)[^"']*)["']/i) || [])[1] ||
      (html.match(/(https?:\/\/[^"'\s]+\.mp4[^"'\s]*)/i) || [])[1];
    if (!direct) throw new Error('SERIENSTREAM_HOSTER_UNRESOLVED_' + (name || 'unknown').toUpperCase());
    return { url: direct, kind: /\.m3u8/i.test(direct) ? 'hls' : 'mp4', headers: { Referer: url } };
  }

  globalThis.searchResults = async query => {
    const q = String(query || '').trim();
    if (q.length > 160) throw new Error('SERIENSTREAM_QUERY_LIMIT');
    return cards(await get(q ? '/suche?term=' + encodeURIComponent(q) : '/')).slice(0, 30);
  };
  globalThis.extractDetails = async input => {
    const path = seriesPath(input);
    return details(await get(path), path);
  };
  globalThis.extractEpisodes = async input => {
    const path = seriesPath(input);
    const first = await get(path);
    const seasons = seasonNumbers(first, path);
    if (!seasons.length) throw new Error('SERIENSTREAM_NO_SEASONS');
    const out = [];
    for (let i = 0; i < seasons.length; i += 3) {
      const batch = await Promise.all(seasons.slice(i, i + 3).map(async season => {
        const page = await get(path + '/staffel-' + season);
        const rows = episodes(page, path, season);
        if (!rows.length) throw new Error('SERIENSTREAM_SEASON_UNAVAILABLE_' + season);
        return rows;
      }));
      for (const rows of batch) out.push(...rows);
    }
    return out;
  };
  globalThis.extractStreamUrl = async (input, lang) => {
    const path = String(input).replace(SITE, '').replace(/\?.*$/, '');
    if (!/^\/serie\/[a-z0-9-]+\/staffel-\d+\/episode-\d+$/i.test(path)) {
      throw new Error('SERIENSTREAM_INVALID_EPISODE');
    }
    const requested = String(lang || '').toLowerCase();
    const page = await get(path);
    const list = tracks(page);
    if (!list.length) throw new Error('SERIENSTREAM_NO_TRACKS');
    const pick = requested === 'sub' ? /englisch|english|sub/i : /deutsch|german/i;
    const track = list.find(item => pick.test(item.label)) || list[0];

    const embed = await gate(path, track.url);
    const stream = await resolveHoster(embed);
    const label = requested === 'sub' ? 'Sub' : 'Dub';
    return {
      streams: [[label + ' Auto', stream.url]],
      subtitles: [],
      headers: stream.headers,
      hoster: hosterName(embed)
    };
  };
  globalThis.discoveryHome = async () => ({ sections: [{ id: 'catalogue', title: 'SerienStream',
    style: 'poster', items: await globalThis.searchResults('') }] });
  globalThis.discoveryFeed = async (feedId, page) => {
    const n = Number(page || 1);
    if (!Number.isInteger(n) || n < 1) throw new Error('SERIENSTREAM_INVALID_PAGE');
    return { items: feedId === 'catalogue' && n === 1 ? await globalThis.searchResults('') : [],
      page: n, hasMore: false };
  };
})();
