const fs = require('node:fs');
const path = require('node:path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');

const dir = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/PoseidonScan');
const manifest = require(path.join(dir, 'module.json'));
const ctx = loadModule(path.join(dir, 'index.js'), { verbose: false });
const base = 'https://poseidon-scans.net';

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log('PASS ' + message);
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

function slugOf(card) {
  return decodeURIComponent(new URL(card.href).pathname.split('/')[2]);
}

function expectedCover(slug) {
  return base + '/api/covers/' + encodeURIComponent(slug);
}

async function imageMagic(url) {
  const response = await fetch(url, {
    headers: { ...manifest.config.streamHeaders, Range: 'bytes=0-63' },
    signal: AbortSignal.timeout(30000)
  });
  const bytes = Buffer.from(await response.arrayBuffer());
  const hex = bytes.subarray(0, 16).toString('hex');
  const valid = hex.startsWith('ffd8ff') || hex.startsWith('89504e47') ||
    (hex.startsWith('52494646') && bytes.subarray(8, 12).toString('ascii') === 'WEBP');
  assert(response.ok && valid, 'real cover bytes: ' + url);
}

(async () => {
  const diagnosis = JSON.parse(fs.readFileSync(path.join(__dirname, 'ps-cover-diagnosis.json'), 'utf8'));
  const pages = await mapLimit(Array.from({ length: diagnosis.pages }, (_, index) => index + 1), 4,
    page => call(ctx, 'searchResults', ['', page], 20000));
  const cards = pages.flat();
  assert(cards.length === diagnosis.total, 'full catalogue returns ' + diagnosis.total + ' cards');
  assert(new Set(cards.map(card => card.href)).size === cards.length, 'full catalogue has unique hrefs');
  assert(cards.every(card => card.image === expectedCover(slugOf(card))),
    'every catalogue card uses the canonical slug cover URL');

  const formerlyBroken = JSON.parse(fs.readFileSync(path.join(__dirname, 'ps-cover-bytes.json'), 'utf8')).invalid;
  const samples = [];
  for (let index = 0; index < formerlyBroken.length && samples.length < 12; index++) {
    samples.push(formerlyBroken[Math.floor(index * formerlyBroken.length / 12)]);
  }
  for (const old of samples) {
    const card = cards.find(item => item.slug === old.slug || slugOf(item) === old.slug);
    assert(card && card.image === expectedCover(old.slug), 'fixed cover URL for ' + old.title);
    await imageMagic(card.image);
    const details = await call(ctx, 'extractDetails', [card.href], 20000);
    assert(details.image === expectedCover(old.slug) && !details.backdrop,
      'details use the same canonical cover for ' + old.title);
    await imageMagic(details.image);
  }

  const home = await call(ctx, 'discoveryHome', [], 15000);
  const homeCards = home.sections[0].items;
  assert(homeCards.every(card => card.image === expectedCover(slugOf(card))),
    'discovery cards use canonical slug covers');
  console.log('POSEIDON COVER REGRESSION CHECKS PASSED');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
