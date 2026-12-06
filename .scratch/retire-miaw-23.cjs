const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { zip } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'zip.cjs'));

const root = path.join(__dirname, '..');
const files = {
  'Franime-1.0.0-beta.11.zip': 'Synthetiq-Module-Making-Kit/Franime/dist/Franime-1.0.0-beta.11.zip',
  'NovaStream-1.0.0-beta.5.zip': 'Synthetiq-Module-Making-Kit/NOVA/dist/NovaStream-1.0.0-beta.5.zip',
  'CineRegal-1.0.0-beta.6.zip': 'Synthetiq-Module-Making-Kit/Cineregal/dist/CineRegal-1.0.0-beta.6.zip',
  'Mugiwara-1.0.0-beta.5.zip': 'Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.5.zip'
};
const entries = {};
for (const [name, rel] of Object.entries(files)) entries[name] = fs.readFileSync(path.join(root, rel));
const buf = zip(entries);
const out = path.join(root, 'bundles', 'Ney-Source-Bundle-23.zip');
fs.writeFileSync(out, buf);
const bundleSha = crypto.createHash('sha256').update(buf).digest('hex');

const now = Date.now();
const repo = JSON.parse(fs.readFileSync(path.join(root, 'repository.json'), 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = 23;
repo.bundle.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-23.zip';
repo.bundle.packagePath = '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-23.zip';
repo.bundle.sha256 = bundleSha;
repo.modules = repo.modules.filter((m) => m.moduleId !== 'miaw-v1');
fs.writeFileSync(path.join(root, 'repository.json'), JSON.stringify(repo, null, 2) + '\n');

const cat = JSON.parse(fs.readFileSync(path.join(root, 'catalogue.json'), 'utf8'));
cat.bundleVersion = 23;
cat.bundleFile = 'bundles/Ney-Source-Bundle-23.zip';
const miaw = cat.modules.find((m) => /Miaw/.test(m.file));
cat.modules = cat.modules.filter((m) => !/Miaw/.test(m.file));
cat.retiredPackages = cat.retiredPackages || [];
for (const v of ['1.0.0-beta.1', '1.0.0-beta.2', '1.0.0-beta.3']) {
  const rel = 'Synthetiq-Module-Making-Kit/Miaw/dist/Miaw-' + v + '.zip';
  const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex');
  if (cat.retiredPackages.some((r) => r.file === rel)) continue;
  cat.retiredPackages.push({ file: rel, moduleId: 'miaw-v1', version: v, sha256: sha, retiredAtMs: now });
}
fs.writeFileSync(path.join(root, 'catalogue.json'), JSON.stringify(cat, null, 2) + '\n');

console.log('bundle', out, buf.length + 'b');
console.log('sha256', bundleSha);
console.log('miaw module entry removed:', !miaw ? 'was absent' : 'yes');
console.log('remaining modules:', repo.modules.map((m) => m.moduleId).join(', '));
