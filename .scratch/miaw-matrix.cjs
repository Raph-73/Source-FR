const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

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

(async () => {
  const seen = new Set(), series = [];
  for (const sort of ['recent', 'rating']) {
    for (let p = 1; p <= 2; p++) {
      const r = await fetch(`${SITE}/series?sort=${sort}&page=${p}`, { headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'fr-FR,fr;q=0.9' } });
      const html = await r.text();
      for (const it of itemsOf(html)) {
        if (it.kind !== 'series' || seen.has(it.id)) continue;
        seen.add(it.id);
        series.push({ id: String(it.id), slug: String(it.slug || ''), title: it.title });
      }
    }
  }
  console.log('series sampled:', series.length);
  const weird = series.filter(s => !/^[a-z0-9][a-z0-9-]*$/.test(s.slug));
  console.log('slugs outside parseRef charset:', weird.length);
  for (const w of weird.slice(0, 20)) console.log('  ', w.id, JSON.stringify(w.slug), w.title);

  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));

  const sample = series.slice(0, 24);
  for (const s of sample) {
    const href = `series-${s.id}-${s.slug}`;
    const t0 = Date.now();
    let det = '', eps = '';
    try {
      const d = await call(ctx, 'extractDetails', [href], 40000);
      det = d ? (d.title || '') : 'null';
    } catch (e) { det = 'ERR ' + e.message; }
    const t1 = Date.now();
    try {
      const list = await call(ctx, 'extractEpisodes', [href], 60000);
      eps = Array.isArray(list) ? list.length + ' eps' : 'not-array';
    } catch (e) { eps = 'ERR ' + e.message; }
    const t2 = Date.now();
    console.log(`${s.id} ${JSON.stringify(s.slug)} | details ${t1 - t0}ms: ${det.slice(0, 50)} | episodes ${t2 - t1}ms: ${eps}`);
  }
})().catch(e => { console.error('probe failed', e); process.exit(1); });
