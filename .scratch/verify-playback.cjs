#!/usr/bin/env node
/* Verify real media bytes for routes returned by the current CineRegal module. */
const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

async function fetchBuf(url, headers, range) {
  const h = Object.assign({}, headers || {});
  if (range) h.Range = range;
  const r = await fetch(url, { headers: h, redirect: 'follow' });
  const b = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get('content-type') || '', buf: b };
}

function mediaChild(text, base) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  let child = '';
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^#EXTINF:/i.test(lines[i])) { child = lines[i + 1]; break; }
    if (/^#EXT-X-STREAM-INF:/i.test(lines[i])) {
      for (let k = i + 1; k < lines.length; k++) if (lines[k] && lines[k][0] !== '#') { child = lines[k]; break; }
      break;
    }
  }
  return child ? new URL(child, base).href : '';
}

async function check(href, headers, label) {
  const pl = await fetchBuf(href, headers);
  const text = pl.buf.toString('utf8');
  if (!text.startsWith('#EXTM3U')) return console.log(`${label} FAIL playlist ${pl.status} ${pl.type}`);
  if (/#EXT-X-KEY[^\n]*METHOD=(?!NONE)/i.test(text)) return console.log(`${label} FAIL encrypted`);
  const kids = mediaChild(text, href);
  if (!kids) return console.log(`${label} FAIL no child`);
  const kid = await fetchBuf(kids, headers);
  const ktext = kid.buf.toString('utf8');
  let segUrl = kids, segText = ktext;
  if (ktext.startsWith('#EXTM3U')) {
    segUrl = mediaChild(ktext, kids);
    if (!segUrl) return console.log(`${label} FAIL no segment`);
  }
  const seg = await fetchBuf(segUrl, headers, 'bytes=0-4095');
  const ts = seg.buf.length >= 377 && seg.buf[0] === 0x47 && seg.buf[188] === 0x47;
  const iso = seg.buf.length >= 8 && ['ftyp', 'styp', 'moof'].includes(seg.buf.toString('ascii', 4, 8));
  const ok = [200, 206].includes(seg.status) && (ts || iso);
  console.log(`${label} ${ok ? 'PLAYS' : 'FAIL'} seg ${seg.status} ${seg.type} ${seg.buf.length}b ${ts ? 'mpeg-ts' : iso ? 'iso-media' : 'unknown'}`);
}

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  const cases = [
    ['movie-1101412', 'Fall 2 (fluxora s1)'],
    ['movie-1561726', 'Masterplan (fluxora s1)'],
    ['movie-1400940', 'Clayface (moviez vostfr)'],
    ['movie-1368337', 'L Odyssee (moviez)'],
    ['tv-1396-s1e1', 'Breaking Bad S1E1 (fluxora)'],
    ['tv-94605-s1e1', 'Arcane S1E1 (moviez)'],
  ];
  for (const [href, label] of cases) {
    try {
      const r = await call(ctx, 'extractStreamUrl', [href, 'sub'], 45000);
      if (!r || !r.url) { console.log(`${label} FAIL no route`); continue; }
      await check(r.url, r.headers || {}, label);
    } catch (e) { console.log(`${label} THROW ${e.message}`); }
  }
})();
