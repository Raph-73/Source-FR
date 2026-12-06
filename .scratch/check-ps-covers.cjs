const fs = require('node:fs');
const path = require('node:path');

const BASE = 'https://poseidon-scans.net';
const HEADERS = {
  Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  Referer: BASE + '/',
  Origin: BASE
};

async function getJson(url) {
  const response = await fetch(url, { headers: { ...HEADERS, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + url);
  return response.json();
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

function coverUrl(item) {
  if (item.coverUrl) return item.coverUrl;
  const raw = clean(item.coverImage).split(/[?#]/)[0];
  if (/^\/?storage\/covers\//i.test(raw)) return BASE + '/api/covers/' + raw.split('/').pop();
  return raw.startsWith('//') ? 'https:' + raw : raw.startsWith('/') ? BASE + raw : BASE + '/' + raw;
}

function magicOf(bytes) {
  const hex = bytes.subarray(0, 16).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'jpeg';
  if (hex.startsWith('89504e47')) return 'png';
  if (hex.startsWith('52494646') && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  if (hex.startsWith('66747970')) return 'avif';
  if (bytes.subarray(0, 3).toString('ascii') === 'GIF') return 'gif';
  if (bytes.subarray(0, 4).toString('ascii') === '<svg') return 'svg';
  if (hex.startsWith('47494638')) return 'gif';
  return hex || 'empty';
}

(async () => {
  const first = await getJson(BASE + '/api/search?q=&page=1');
  const pages = Number(first.pages) || 1;
  const lists = await mapLimit(Array.from({ length: pages }, (_, index) => index + 1), 4, async page => {
    const data = await getJson(BASE + '/api/search?q=&page=' + page);
    return Array.isArray(data.mangas) ? data.mangas : [];
  });
  const items = lists.flat().map(item => ({ title: item.title, slug: item.slug, url: coverUrl(item) }));

  const checked = await mapLimit(items, 4, async item => {
    try {
      const response = await fetch(item.url, {
        headers: { ...HEADERS, Range: 'bytes=0-63' },
        signal: AbortSignal.timeout(30000)
      });
      const bytes = Buffer.from(await response.arrayBuffer());
      const extension = (new URL(item.url).pathname.split('.').pop() || '').toLowerCase();
      return {
        ...item,
        status: response.status,
        contentType: response.headers.get('content-type') || '',
        contentLength: response.headers.get('content-length') || '',
        bytes: bytes.length,
        extension,
        magic: magicOf(bytes),
        valid: response.ok && ['jpeg', 'png', 'webp'].includes(magicOf(bytes))
      };
    } catch (error) {
      return { ...item, error: String(error.message || error), valid: false };
    }
  });

  const invalid = checked.filter(item => !item.valid);
  const byMagic = {};
  const byExtension = {};
  const byStatus = {};
  for (const item of checked) {
    byMagic[item.magic || 'error'] = (byMagic[item.magic || 'error'] || 0) + 1;
    byExtension[item.extension || 'none'] = (byExtension[item.extension || 'none'] || 0) + 1;
    byStatus[item.status || 'error'] = (byStatus[item.status || 'error'] || 0) + 1;
  }
  console.log('checked', checked.length, 'covers');
  console.log('by magic', JSON.stringify(byMagic));
  console.log('by extension', JSON.stringify(byExtension));
  console.log('by status', JSON.stringify(byStatus));
  console.log('invalid', invalid.length);
  console.log(JSON.stringify(invalid, null, 2));
  fs.writeFileSync(path.join(__dirname, 'ps-cover-bytes.json'), JSON.stringify({ checked, invalid }, null, 2));
})().catch(error => {
  console.error(error);
  process.exit(1);
});
