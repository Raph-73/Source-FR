const path = require('node:path');
const root = path.join(__dirname, '..');
const { loadModule, call } = require(path.join(root, 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const SITE = 'https://miaw.tv';

function balancedAt(text, start, open, close) {
  if (start < 0 || text.charAt(start) !== open) return '';
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text.charAt(i);
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === open) depth++;
    else if (ch === close) { depth--; if (depth === 0) return text.slice(start, i + 1); }
  }
  return '';
}
function itemsOf(html) {
  const text = html.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  const out = []; let at = text.indexOf('"item":');
  while (at !== -1) {
    const start = text.indexOf('{', at);
    const raw = balancedAt(text, start, '{', '}');
    if (raw) { try { const v = JSON.parse(raw); if (v && (v.kind === 'movie' || v.kind === 'series') && v.id) out.push(v); } catch (_) {} }
    at = text.indexOf('"item":', at + 7);
  }
  return out;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const ctx = loadModule(path.join(root, 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const movies = [], series = [];
  for (const p of [1, 2, 3]) {
    for (const [kind, bucket] of [['movies', movies], ['series', series]]) {
      const r = await fetch(`${SITE}/${kind}?sort=recent&page=${p}`, { headers: { 'User-Agent': UA, Accept: 'text/html' } });
      for (const it of itemsOf(await r.text())) {
        if (it.kind === (kind === 'movies' ? 'movie' : 'series')) bucket.push(it);
      }
      await sleep(300);
    }
  }
  const uniq = (arr) => { const s = new Set(), o = []; for (const x of arr) { if (s.has(x.id)) continue; s.add(x.id); o.push(x); } return o; };
  const list = [
    ...uniq(movies).slice(0, 25).map(x => ({ href: `movie-${x.id}-${x.slug}`, kind: 'movie', title: x.title, slug: x.slug })),
    ...uniq(series).slice(0, 25).map(x => ({ href: `series-${x.id}-${x.slug}`, kind: 'series', title: x.title, slug: x.slug }))
  ];
  let fails = 0;
  for (const t of list) {
    let out = '';
    try {
      const d = await call(ctx, 'extractDetails', [t.href], 40000);
      if (!d) { out = 'NULL'; fails++; }
      else {
        const missing = [];
        if (!d.image) missing.push('image');
        if (!d.description) missing.push('desc');
        if (!d.title) missing.push('title');
        out = 'ok title=' + String(d.title).slice(0, 30) + (missing.length ? ' missing=' + missing.join('/') : '');
      }
    } catch (e) { out = 'ERR ' + e.message; fails++; }
    if (out !== 'ok' && !/^ok /.test(out)) console.log(t.kind, t.href, t.slug, '=>', out);
    await sleep(250);
  }
  console.log('checked', list.length, 'failures', fails);
})().catch(e => { console.error('probe failed', e); process.exit(1); });
