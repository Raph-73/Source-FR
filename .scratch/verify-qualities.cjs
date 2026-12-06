const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const CASES = [
  ['movie-1368337', 'vf', "L'Odyssee"],
  ['movie-1400940', 'vf', 'Clayface'],
  ['movie-1561726', 'vf', 'Masterplan'],
  ['movie-1101412', 'vf', 'Fall 2'],
  ['tv-100757-s1e1', 'vf', 'Outer Banks S1E1'],
  ['tv-100757-s1e2', 'vf', 'Outer Banks S1E2'],
  ['tv-100757-s1e3', 'vf', 'Outer Banks S1E3'],
  ['tv-1396-s1e1', 'vf', 'Breaking Bad S1E1'],
  ['tv-94605-s1e1', 'vf', 'Arcane S1E1']
];

async function get(url, headers, range) {
  const h = Object.assign({}, headers || {});
  if (range) h.Range = range;
  const r = await fetch(url, { headers: h, redirect: 'follow' });
  const b = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get('content-type') || '', buf: b, text: b.toString('utf8') };
}
function firstChild(text, base) {
  const lines = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    if (/^#EXT-X-STREAM-INF/i.test(lines[i])) {
      for (let k = i + 1; k < lines.length; k++) if (lines[k] && lines[k][0] !== '#') return new URL(lines[k], base).href;
    }
  }
  for (const l of lines) if (l[0] !== '#') return new URL(l, base).href;
  return '';
}
async function validate(url, headers) {
  try {
    const m = await get(url, headers);
    if (!m.text.startsWith('#EXTM3U')) return 'playlist ' + m.status + ' ' + m.buf.length + 'b';
    let mediaUrl = url, mediaText = m.text;
    if (/#EXT-X-STREAM-INF/i.test(m.text)) {
      mediaUrl = firstChild(m.text, url);
      const p = await get(mediaUrl, headers);
      if (!p.text.startsWith('#EXTM3U')) return 'media ' + p.status;
      mediaText = p.text;
    }
    const segs = (mediaText.match(/#EXTINF/g) || []).length;
    if (!segs) return 'no segments';
    if (/#EXT-X-KEY[^\n]*METHOD=(?!NONE)/i.test(mediaText)) return 'encrypted';
    const seg = await get(firstChild(mediaText, mediaUrl), headers, 'bytes=0-4095');
    const ts = seg.buf.length > 377 && seg.buf[0] === 0x47;
    return (ts && [200, 206].includes(seg.status) ? 'PLAYS' : 'seg ' + seg.status) + ' ' + segs + 'segs';
  } catch (e) { return 'THROW ' + e.message; }
}

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  for (const [href, lang, label] of CASES) {
    const r = await call(ctx, 'extractStreamUrl', [href, lang], 45000);
    console.log(`\n=== ${label} ===`);
    if (!r || !r.url) { console.log('  FAIL', JSON.stringify(r && r.error)); continue; }
    const qs = r.qualities || [];
    console.log('  default:', r.quality, '| provider:', r.provider, '| servers:', (r.servers || []).map((s) => s.name).join(','));
    for (const q of qs) console.log(`  ${q.label.padEnd(26)} ${await validate(q.url, q.headers || r.headers)}`);
  }
})();
