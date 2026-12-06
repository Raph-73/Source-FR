const fs = require('fs');
const path = require('path');

const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

function jsonArrayAt(text, marker) {
  const start = text.indexOf(marker);
  if (start < 0) return null;
  const open = text.indexOf('[', start + marker.length);
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) return text.slice(open, i + 1);
  }
  return null;
}

async function inspectImage(url, referer) {
  const response = await fetch(url, {
    headers: { 'User-Agent': ua, ...(referer ? { Referer: referer } : {}) },
    signal: AbortSignal.timeout(30000)
  });
  const bytes = Buffer.from(await response.arrayBuffer());
  console.log(JSON.stringify({
    page: url.split('/').pop(),
    referer: Boolean(referer),
    status: response.status,
    type: response.headers.get('content-type'),
    bytes: bytes.length,
    magic: bytes.subarray(0, 16).toString('hex')
  }));
}

async function inspectJson(url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': ua, Referer: 'https://novelfrance.fr/' },
    signal: AbortSignal.timeout(30000)
  });
  const text = await response.text();
  let data = null;
  try { data = JSON.parse(text); } catch (_) {}
  console.log(JSON.stringify({
    url,
    status: response.status,
    type: response.headers.get('content-type'),
    bytes: text.length,
    keys: data && typeof data === 'object' ? Object.keys(data) : [],
    title: data && data.title,
    slug: data && data.slug,
    paragraphs: data && Array.isArray(data.paragraphs) ? data.paragraphs.length : null
  }));
}

(async () => {
  const html = fs.readFileSync(path.join(process.env.TEMP, 'ps-chapter.html'), 'utf8')
    .replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  const raw = jsonArrayAt(html, '"initialData":{"images":');
  const images = JSON.parse(raw).sort((a, b) => a.order - b.order);
  console.log('Poseidon images', images.length, images[0], images[images.length - 1]);
  for (const image of [images[0], images[images.length - 1]]) {
    const url = new URL(image.originalUrl, 'https://poseidon-scans.net').href;
    await inspectImage(url, '');
    await inspectImage(url, 'https://poseidon-scans.net/');
  }

  for (const url of [
    'https://novelfrance.fr/api/novels/solo-leveling',
    'https://novelfrance.fr/api/novel/solo-leveling',
    'https://novelfrance.fr/api/chapter/solo-leveling/chapter-1',
    'https://novelfrance.fr/api/chapters/solo-leveling/chapter-1',
    'https://novelfrance.fr/api/chapter/solo-leveling/1'
  ]) await inspectJson(url);
})().catch(error => { console.error(error); process.exit(1); });
