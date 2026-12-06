const fs = require('fs');
const path = require('path');
const source = fs.readFileSync(path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/SportingStream/index.js'), 'utf8');
const block = source.slice(source.indexOf('var STATIC_CHANNELS'), source.indexOf('];', source.indexOf('var STATIC_CHANNELS')));
const urls = [...block.matchAll(/'((?:https:\/\/)[^']+)'/g)].map(match => match[1]);
let cursor = 0;
let failures = 0;
async function worker() {
  while (cursor < urls.length) {
    const url = urls[cursor++];
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      const bytes = Buffer.from(await response.arrayBuffer());
      const magic = bytes.subarray(0, 12).toString('hex');
      const image = response.ok && (magic.startsWith('89504e47') || magic.startsWith('ffd8ff') ||
        (magic.startsWith('52494646') && bytes.subarray(8, 12).toString('ascii') === 'WEBP'));
      if (!image) failures++;
      console.log((image ? 'PASS' : 'FAIL') + ' ' + response.status + ' ' + bytes.length + ' ' + url);
    } catch (error) {
      failures++;
      console.log('FAIL ' + error.message + ' ' + url);
    }
  }
}
(async () => {
  await Promise.all([worker(), worker(), worker(), worker()]);
  console.log('logos', urls.length, 'failures', failures);
  if (failures) process.exit(1);
})().catch(error => { console.error(error); process.exit(1); });
