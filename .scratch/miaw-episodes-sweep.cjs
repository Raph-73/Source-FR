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
  const calls = [];
  const origFetch = ctx.fetchv2;
  ctx.fetchv2 = (url, headers, method, body, options) => {
    const t = Date.now();
    return origFetch(url, headers, method, body, options).then(res => {
      calls.push({ url: String(url), status: res && res.status, ms: Date.now() - t });
      return res;
    }, err => {
      calls.push({ url: String(url), status: 'ERR ' + err.message, ms: Date.now() - t });
      throw err;
    });
  };

  const series = [];
  for (const p of [1, 2, 3, 4]) {
    for (const sort of ['az', 'rating']) {
      const r = await fetch(`${SITE}/series?sort=${sort}&page=${p}`, { headers: { 'User-Agent': UA, Accept: 'text/html' } });
      for (const it of itemsOf(await r.text())) if (it.kind === 'series') series.push(it);
      await sleep(250);
    }
  }
  const seen = new Set(), list = [];
  for (const s of series) { if (seen.has(s.id)) continue; seen.add(s.id); list.push(s); }
  console.log('series collected', list.length);

  let fails = 0, slow = 0;
  for (const s of list.slice(0, 30)) {
    calls.length = 0;
    const t = Date.now();
    let out;
    try { const l = await call(ctx, 'extractEpisodes', [`series-${s.id}-${s.slug}`], 90000); out = Array.isArray(l) ? l.length + ' eps' : 'not-array'; }
    catch (e) { out = 'ERR ' + e.message; }
    const total = Date.now() - t;
    const bad = calls.filter(c => c.status !== 200);
    if (/^ERR/.test(out) || bad.length) {
      fails++;
      console.log(`FAIL ${s.id} ${s.slug} | ${total}ms | ${out} | calls=${calls.length} bad=${JSON.stringify(bad.slice(0, 3))}`);
    } else if (total > 4000) {
      slow++;
      console.log(`SLOW ${s.id} ${s.slug} | ${total}ms | ${out} | calls=${calls.length}`);
    }
    await sleep(400);
  }
  console.log('checked 30, failures', fails, 'slow', slow);
})().catch(e => { console.error('probe failed', e); process.exit(1); });
