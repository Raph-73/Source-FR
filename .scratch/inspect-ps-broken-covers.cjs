const fs = require('node:fs');
const path = require('node:path');

const BASE = 'https://poseidon-scans.net';
const HEADERS = {
  Accept: 'text/html,application/xhtml+xml,*/*',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  Referer: BASE + '/',
  Origin: BASE
};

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

function imageFields(item) {
  const out = {};
  for (const [key, value] of Object.entries(item || {})) {
    if (/cover|image|poster|thumbnail/i.test(key) ||
        (typeof value === 'string' && /cover|image|uploads|storage/i.test(value))) out[key] = value;
  }
  return out;
}

function metadata(html) {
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
    mangaImageFields: imageFields(manga),
    ldImage: ld && ld.image,
    ogImage: og ? og[1] : ''
  };
}

(async () => {
  const diagnosis = JSON.parse(fs.readFileSync(path.join(__dirname, 'ps-cover-bytes.json'), 'utf8'));
  const invalid = diagnosis.invalid;
  const inspected = await mapLimit(invalid, 4, async item => {
    try {
      const response = await fetch(BASE + '/serie/' + encodeURIComponent(item.slug), {
        headers: HEADERS,
        signal: AbortSignal.timeout(30000)
      });
      const html = await response.text();
      return { ...item, seriesStatus: response.status, series: metadata(html) };
    } catch (error) {
      return { ...item, seriesError: String(error.message || error) };
    }
  });
  fs.writeFileSync(path.join(__dirname, 'ps-broken-cover-metadata.json'), JSON.stringify(inspected, null, 2));
  console.log('inspected', inspected.length);
  console.log(JSON.stringify(inspected.slice(0, 30), null, 2));
  const patterns = {};
  for (const item of inspected) {
    const key = JSON.stringify({
      manga: item.series && item.series.mangaImageFields,
      ld: item.series && item.series.ldImage,
      og: item.series && item.series.ogImage
    });
    patterns[key] = (patterns[key] || 0) + 1;
  }
  console.log('distinct metadata patterns', Object.keys(patterns).length);
})().catch(error => {
  console.error(error);
  process.exit(1);
});
