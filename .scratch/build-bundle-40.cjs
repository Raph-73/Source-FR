const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { zip } = require('../Synthetiq-Module-Making-Kit/tools/zip.cjs');

const root = path.join(__dirname, '..');
const files = {
  'Franime-1.0.0-beta.11.zip': 'Synthetiq-Module-Making-Kit/Franime/dist/Franime-1.0.0-beta.11.zip',
  'NovaStream-1.0.0-beta.5.zip': 'Synthetiq-Module-Making-Kit/NOVA/dist/NovaStream-1.0.0-beta.5.zip',
  'CineRegal-1.0.0-beta.6.zip': 'Synthetiq-Module-Making-Kit/Cineregal/dist/CineRegal-1.0.0-beta.6.zip',
  'Mugiwara-1.0.0-beta.11.zip': 'Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.11.zip',
  'MetaFlix-1.0.0-beta.4.zip': 'Synthetiq-Module-Making-Kit/Metaflix/dist/MetaFlix-1.0.0-beta.4.zip',
  'SportingStream-1.0.0-beta.4.zip': 'Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-1.0.0-beta.4.zip',
  'SushiScan-1.0.0-beta.3.zip': 'Synthetiq-Module-Making-Kit/SushiScan/dist/SushiScan-1.0.0-beta.3.zip',
  'PoseidonScan-1.0.0-beta.2.zip': 'Synthetiq-Module-Making-Kit/PoseidonScan/dist/PoseidonScan-1.0.0-beta.2.zip',
  'NovelFrance-1.0.0-beta.1.zip': 'Synthetiq-Module-Making-Kit/NovelFrance/dist/NovelFrance-1.0.0-beta.1.zip'
};
const entries = {};
const hashes = {};
for (const [name, relative] of Object.entries(files)) {
  const bytes = fs.readFileSync(path.join(root, relative));
  entries[name] = bytes;
  hashes[name] = crypto.createHash('sha256').update(bytes).digest('hex');
}
const bytes = zip(entries);
const out = path.join(root, 'bundles', 'Ney-Source-Bundle-40.zip');
fs.writeFileSync(out, bytes);
const bundleSha = crypto.createHash('sha256').update(bytes).digest('hex');
console.log('bundle', out, bytes.length + ' bytes');
console.log('sha256', bundleSha);
for (const [name, sha] of Object.entries(hashes)) console.log(name, sha);
fs.writeFileSync(path.join(__dirname, 'bundle-40.json'), JSON.stringify({ bundleSha, hashes }, null, 2));
