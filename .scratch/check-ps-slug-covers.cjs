const fs = require('node:fs');
const path = require('node:path');

const BASE = 'https://poseidon-scans.net';
const HEADERS = {
  Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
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

function validMagic(bytes) {
  const hex = bytes.subarray(0, 16).toString('hex');
  return hex.startsWith('ffd8ff') || hex.startsWith('89504e47') ||
    (hex.startsWith('52494646') && bytes.subarray(8, 12).toString('ascii') === 'WEBP');
}

(async () => {
  const previous = JSON.parse(fs.readFileSync(path.join(__dirname, 'ps-cover-bytes.json'), 'utf8'));
  const checked = await mapLimit(previous.checked, 4, async item => {
    const url = BASE + '/api/covers/' + encodeURIComponent(item.slug);
    try {
      const response = await fetch(url, {
        headers: { ...HEADERS, Range: 'bytes=0-63' },
        signal: AbortSignal.timeout(30000)
      });
      const bytes = Buffer.from(await response.arrayBuffer());
      return { title: item.title, slug: item.slug, url, status: response.status, bytes: bytes.length, valid: response.ok && validMagic(bytes) };
    } catch (error) {
      return { title: item.title, slug: item.slug, url, error: String(error.message || error), valid: false };
    }
  });
  const invalid = checked.filter(item => !item.valid);
  console.log('checked', checked.length, 'slug cover URLs');
  console.log('valid', checked.length - invalid.length);
  console.log('invalid', invalid.length);
  console.log(JSON.stringify(invalid, null, 2));
  fs.writeFileSync(path.join(__dirname, 'ps-slug-cover-bytes.json'), JSON.stringify({ checked, invalid }, null, 2));
  if (invalid.length) process.exitCode = 1;
})().catch(error => {
  console.error(error);
  process.exit(1);
});
