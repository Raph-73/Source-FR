const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { zip } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'zip.cjs'));

const root = path.join(__dirname, '..');
const files = {
  'Franime-1.0.0-beta.11.zip': 'Synthetiq-Module-Making-Kit/Franime/dist/Franime-1.0.0-beta.11.zip',
  'NovaStream-1.0.0-beta.5.zip': 'Synthetiq-Module-Making-Kit/NOVA/dist/NovaStream-1.0.0-beta.5.zip',
  'CineRegal-1.0.0-beta.6.zip': 'Synthetiq-Module-Making-Kit/Cineregal/dist/CineRegal-1.0.0-beta.6.zip',
  'StreamFlix-1.0.0-beta.2.zip': 'Synthetiq-Module-Making-Kit/StreamFlix/dist/StreamFlix-1.0.0-beta.2.zip',
  'Mugiwara-1.0.0-beta.4.zip': 'Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.4.zip'
};
const entries = {};
for (const [name, rel] of Object.entries(files)) entries[name] = fs.readFileSync(path.join(root, rel));
const buf = zip(entries);
const out = path.join(root, 'bundles', 'Ney-Source-Bundle-17.zip');
fs.writeFileSync(out, buf);
console.log('bundle', out, buf.length + 'b');
console.log('sha256', crypto.createHash('sha256').update(buf).digest('hex'));
for (const [name, rel] of Object.entries(files)) {
  console.log(' ', name, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex'));
}
