const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const CASES = [
  ['tv-100757-s1e1', 'vf', 'Outer Banks S1E1'],
  ['tv-100757-s1e2', 'vf', 'Outer Banks S1E2'],
  ['tv-100757-s1e3', 'vf', 'Outer Banks S1E3'],
  ['movie-1368337', 'vf', "L'Odyssee (film)"]
];

async function get(url, headers, range) {
  const h = Object.assign({}, headers || {});
  if (range) h.Range = range;
  const r = await fetch(url, { headers: h, redirect: 'follow' });
  const b = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get('content-type') || '', enc: r.headers.get('content-encoding') || '', buf: b, text: b.toString('utf8') };
}

function firstMedia(text, base) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    if (/^#EXT-X-STREAM-INF/i.test(lines[i])) {
      for (let k = i + 1; k < lines.length; k++) if (lines[k] && lines[k][0] !== '#') return new URL(lines[k], base).href;
    }
  }
  for (const l of lines) if (l[0] !== '#') return new URL(l, base).href;
  return '';
}

async function validate(label, url, headers) {
  const variants = [
    ['headers', headers],
    ['identity', Object.assign({}, headers, { 'Accept-Encoding': 'identity' })],
    ['gzip', Object.assign({}, headers, { 'Accept-Encoding': 'gzip' })],
    ['br,zstd', Object.assign({}, headers, { 'Accept-Encoding': 'gzip, deflate, br, zstd' })]
  ];
  for (const [tag, h] of variants) {
    try {
      const m = await get(url, h);
      if (!m.text.startsWith('#EXTM3U')) { console.log(`  ${label}/${tag}: FAIL playlist ${m.status} ${m.enc || '-'} ${m.buf.length}b`); continue; }
      let mediaUrl = url, mediaText = m.text;
      if (/#EXT-X-STREAM-INF/i.test(m.text)) {
        mediaUrl = firstMedia(m.text, url);
        const p = await get(mediaUrl, h);
        if (!p.text.startsWith('#EXTM3U')) { console.log(`  ${label}/${tag}: FAIL media ${p.status}`); continue; }
        mediaText = p.text;
      }
      const segs = (mediaText.match(/#EXTINF/g) || []).length;
      if (!segs) { console.log(`  ${label}/${tag}: FAIL no segments (${m.buf.length}b)`); continue; }
      if (/#EXT-X-KEY[^\n]*METHOD=(?!NONE)/i.test(mediaText)) { console.log(`  ${label}/${tag}: FAIL encrypted`); continue; }
      const segUri = firstMedia(mediaText, mediaUrl);
      const seg = await get(segUri, h, 'bytes=0-4095');
      const ts = seg.buf.length > 377 && seg.buf[0] === 0x47;
      console.log(`  ${label}/${tag}: OK ${m.buf.length}b | ${segs} segs | seg ${seg.status} ${seg.type} ${seg.buf.length}b ts=${ts}`);
    } catch (e) { console.log(`  ${label}/${tag}: THROW ${e.message}`); }
  }
}

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  for (const [href, lang, label] of CASES) {
    const t0 = Date.now();
    const r = await call(ctx, 'extractStreamUrl', [href, lang], 45000);
    const ms = Date.now() - t0;
    console.log(`\n=== ${label} (${ms}ms) ===`);
    if (!r || !r.url) { console.log('  FAIL', JSON.stringify(r && r.error)); continue; }
    console.log('  url:', r.url);
    console.log('  headers:', JSON.stringify(r.headers));
    console.log('  quality:', r.quality, '| provider:', r.provider);
    console.log('  qualities:', (r.qualities || []).map(q => q.label + ' -> ' + q.url.slice(0, 90)).join('\n             '));
    console.log('  servers:', (r.servers || []).map(s => s.name + '/' + s.lang + ' q=' + (s.qualities || []).length).join(', '));
    await validate('primary', r.url, r.headers || {});
    const vidzy = (r.servers || []).find(s => s.name === 'Vidzy');
    if (vidzy && vidzy.url !== r.url) await validate('vidzy-server', vidzy.url, vidzy.headers || {});
  }
})();
