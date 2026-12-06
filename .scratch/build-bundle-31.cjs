const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { zip } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'zip.cjs'));

const root = path.join(__dirname, '..');
const files = {
  'Franime-1.0.0-beta.11.zip': 'Synthetiq-Module-Making-Kit/Franime/dist/Franime-1.0.0-beta.11.zip',
  'NovaStream-1.0.0-beta.5.zip': 'Synthetiq-Module-Making-Kit/NOVA/dist/NovaStream-1.0.0-beta.5.zip',
  'CineRegal-1.0.0-beta.6.zip': 'Synthetiq-Module-Making-Kit/Cineregal/dist/CineRegal-1.0.0-beta.6.zip',
  'Mugiwara-1.0.0-beta.9.zip': 'Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.9.zip',
  'MetaFlix-1.0.0-beta.2.zip': 'Synthetiq-Module-Making-Kit/Metaflix/dist/MetaFlix-1.0.0-beta.2.zip',
  'SportingStream-1.0.0-beta.3.zip': 'Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-1.0.0-beta.3.zip'
};
const entries = {}, hashes = {};
for (const [name, rel] of Object.entries(files)) {
  const buf = fs.readFileSync(path.join(root, rel));
  entries[name] = buf;
  hashes[name] = crypto.createHash('sha256').update(buf).digest('hex');
}
const buf = zip(entries);
const out = path.join(root, 'bundles', 'Ney-Source-Bundle-31.zip');
fs.writeFileSync(out, buf);
const bundleSha = crypto.createHash('sha256').update(buf).digest('hex');
console.log('bundle', out, buf.length + 'b');
console.log('sha256', bundleSha);
for (const [name, sha] of Object.entries(hashes)) console.log(' ', name, sha);
fs.writeFileSync(path.join(__dirname, 'bundle-31.json'), JSON.stringify({ bundleSha, hashes }, null, 2));
