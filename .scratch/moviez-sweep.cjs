#!/usr/bin/env node
/* Sweep api.moviez.ac for movies and serie episodes: page token -> /api/v2/stream -> HLS. */
const https = require('node:https');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function req(url, h, m, b) {
  return new Promise((res, rej) => {
    const r = https.request(new URL(url), { method: m || 'GET', headers: Object.assign({ 'User-Agent': UA }, h || {}) }, (x) => {
      const a = [];
      x.on('data', (c) => a.push(c));
      x.on('end', () => res({ s: x.statusCode, h: x.headers, b: Buffer.concat(a) }));
    });
    r.on('error', rej);
    r.setTimeout(20000, () => r.destroy(new Error('t/o')));
    if (b) r.write(b);
    r.end();
  });
}

async function probe(url, referer) {
  const out = { url, status: 0 };
  const page = await req(url, { Referer: referer || 'https://cineregal.onl/', Accept: 'text/html' });
  out.status = page.s;
  if (page.s !== 200) return out;
  const html = page.b.toString();
  const cfgM = html.match(/window\.P2\s*=\s*(\{[^}]*\})/);
  if (!cfgM) return out;
  const cfg = JSON.parse(cfgM[1]);
  out.lang = cfg.lang;
  const sr = await req('https://api.moviez.ac/api/v2/stream',
    { 'Content-Type': 'application/json', Accept: 'application/json', Referer: url, Origin: 'https://api.moviez.ac' }, 'POST', JSON.stringify({ t: cfg.t }));
  out.streamStatus = sr.s;
  if (sr.s !== 200) return out;
  let j; try { j = JSON.parse(sr.b.toString()); } catch (_) { return out; }
  if (!j.hls) return out;
  out.hls = j.hls;
  const master = await req(j.hls, { Referer: 'https://api.moviez.ac/', Accept: 'application/vnd.apple.mpegurl,*/*' });
  const mt = master.b.toString();
  out.masterStatus = master.s;
  let variantUrl = j.hls;
  if (/#EXT-X-STREAM-INF/i.test(mt)) {
    const lines = mt.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (/^#EXT-X-STREAM-INF/i.test(lines[i])) {
        for (let k = i + 1; k < lines.length; k++) if (lines[k] && lines[k][0] !== '#') { variantUrl = new URL(lines[k].trim(), j.hls).toString(); break; }
        break;
      }
    }
    const vr = await req(variantUrl, { Referer: 'https://api.moviez.ac/', Accept: 'application/vnd.apple.mpegurl,*/*' });
    out.variantStatus = vr.s;
    const vt = vr.b.toString();
    out.media = /#EXTINF:/.test(vt);
    out.encrypted = /#EXT-X-KEY\s*:[^\n]*METHOD\s*=\s*(?!NONE)/i.test(vt);
    out.segments = (vt.match(/#EXTINF:/g) || []).length;
    out.variantUrl = variantUrl;
  } else {
    out.media = /#EXTINF:/.test(mt);
    out.encrypted = /#EXT-X-KEY\s*:[^\n]*METHOD\s*=\s*(?!NONE)/i.test(mt);
    out.segments = (mt.match(/#EXTINF:/g) || []).length;
  }
  return out;
}

(async () => {
  const mode = process.argv[2] || 'movies';
  let items;
  if (mode === 'movies') {
    items = [['1058424', 'Hope'], ['969681', 'Spider-Man BND'], ['1101412', 'Fall 2'], ['1400940', 'Clayface'], ['1368337', 'L Odyssee'], ['1291595', 'Insidious'], ['1514026', 'Buddy'], ['1148365', 'Matchbox'], ['1423191', 'Resident Evil'], ['1232569', 'Pinocchio'], ['1384216', 'Dog Stars'], ['791523', 'Wildwood'], ['1561726', 'Masterplan'], ['1657630', 'El despertar'], ['1228834', 'The Fix'], ['1283515', 'Verity'], ['1294189', 'Mongoose'], ['1153576', 'Street Fighter'], ['1236045', 'Animals'], ['1712451', 'Resident Dead']]
      .map(([id, n]) => ['https://api.moviez.ac/' + id + '?lang=vf', n]);
  } else {
    items = [['1396', 1, 1, 'Breaking Bad'], ['1399', 1, 1, 'GoT'], ['66732', 1, 1, 'Stranger Things'], ['100088', 1, 1, 'Last of Us'], ['37854', 1, 1, 'One Piece'], ['94605', 1, 1, 'Arcane']]
      .map(([id, s, e, n]) => ['https://api.moviez.ac/serie/' + id + '/' + s + '/' + e + '?lang=vf', n]);
  }
  let ok = 0;
  for (const [url, name] of items) {
    const t = Date.now();
    try {
      const r = await probe(url);
      const good = r.media && !r.encrypted;
      if (good) ok++;
      console.log(name, Date.now() - t + 'ms', good ? 'OK' : 'FAIL', 'lang=' + (r.lang || '-'), 'stream=' + (r.streamStatus || '-'), 'master=' + (r.masterStatus || '-'), 'variant=' + (r.variantStatus || '-'), 'segments=' + (r.segments || 0), r.encrypted ? 'ENCRYPTED' : '');
    } catch (e) { console.log(name, 'ERR', e.message); }
  }
  console.log(ok + '/' + items.length);
})();
