const fs = require('node:fs');
const path = require('node:path');

const BASE = 'https://poseidon-scans.net';
const HEADERS = {
  Accept: 'application/json, text/html, */*',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  Referer: BASE + '/',
  Origin: BASE
};

async function get(url, json) {
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + url);
  return json ? response.json() : response.text();
}

async function mapLimit(items, limit, worker) {
  const out = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next++;
      out[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return out;
}

function clean(value) {
  return value == null ? '' : String(value).trim();
}

function absolute(raw) {
  const value = clean(raw);
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('//')) return 'https:' + value;
  return BASE + (value.startsWith('/') ? value : '/' + value);
}

function moduleCover(item) {
  if (!item) return '';
  if (item.coverUrl) return absolute(item.coverUrl);
  const raw = clean(item.coverImage).split(/[?#]/)[0];
  if (!raw) return '';
  if (/^\/?storage\/covers\//i.test(raw)) return BASE + '/api/covers/' + raw.split('/').pop();
  return absolute(raw);
}

function imageFields(item) {
  if (!item || typeof item !== 'object') return {};
  const out = {};
  for (const [key, value] of Object.entries(item)) {
    if (/cover|image|poster|thumbnail/i.test(key) ||
        (typeof value === 'string' && /cover|image|uploads|storage/i.test(value))) {
      out[key] = value;
    }
  }
  return out;
}

function balancedValue(text, marker, open, close) {
  const markerIndex = text.indexOf(marker);
  if (markerIndex < 0) return null;
  const start = text.indexOf(open, markerIndex + marker.length);
  if (start < 0) return null;
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
}

function parseJson(value) {
  try { return JSON.parse(value); } catch (_) { return null; }
}

function seriesMetadata(html) {
  const text = html.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  const manga = parseJson(balancedValue(text, '"manga":', '{', '}')) || {};
  let ld = null;
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let match;
  while ((match = re.exec(html))) {
    const data = parseJson(match[1]);
    if (data && data['@type'] === 'ComicSeries') { ld = data; break; }
  }
  const og = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  return {
    mangaKeys: Object.keys(manga),
    mangaImageFields: imageFields(manga),
    moduleCover: moduleCover(manga),
    ldImage: ld && ld.image,
    ogImage: og ? og[1] : ''
  };
}

(async () => {
  const first = await get(BASE + '/api/search?q=&page=1', true);
  const pages = Number(first.pages) || 1;
  const all = await mapLimit(Array.from({ length: pages }, (_, index) => index + 1), 4, async page => {
    const data = await get(BASE + '/api/search?q=&page=' + page, true);
    return Array.isArray(data.mangas) ? data.mangas : [];
  });
  const mangas = all.flat();
  const missing = mangas.filter(item => !moduleCover(item));
  const unusual = mangas.filter(item => moduleCover(item) && !/^https:\/\/poseidon-scans\.net\/api\/covers\//i.test(moduleCover(item)));
  console.log('catalogue', mangas.length, 'titles across', pages, 'pages');
  console.log('missing module covers', missing.length);
  console.log('non /api/covers URLs', unusual.length);
  console.log('missing raw fields', JSON.stringify(missing.map(item => ({ title: item.title, slug: item.slug, fields: imageFields(item) })), null, 2));
  console.log('unusual samples', JSON.stringify(unusual.slice(0, 20).map(item => ({ title: item.title, slug: item.slug, url: moduleCover(item), fields: imageFields(item) })), null, 2));

  const inspected = await mapLimit(missing, 4, async item => ({
    title: item.title,
    slug: item.slug,
    searchFields: imageFields(item),
    series: seriesMetadata(await get(BASE + '/serie/' + encodeURIComponent(item.slug), false))
  }));
  const output = path.join(__dirname, 'ps-cover-diagnosis.json');
  fs.writeFileSync(output, JSON.stringify({ pages, total: mangas.length, missing, unusual, inspected }, null, 2));
  console.log('series pages inspected', inspected.length);
  console.log('series cover patterns', JSON.stringify(inspected.map(item => ({
    title: item.title,
    slug: item.slug,
    moduleCover: item.series.moduleCover,
    mangaImageFields: item.series.mangaImageFields,
    ldImage: item.series.ldImage,
    ogImage: item.series.ogImage
  })), null, 2));
  console.log('saved', output);
})().catch(error => {
  console.error(error);
  process.exit(1);
});
