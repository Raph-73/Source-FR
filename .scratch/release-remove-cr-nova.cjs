// Remove CineRegal and Nova Stream from the repository index and rebuild the bundle.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const bundleVersion = 57;
const bundleName = 'Ney-Source-Bundle-' + bundleVersion + '.zip';
const bundlePath = path.join(root, 'bundles', bundleName);
const previousBundle = path.join(root, 'bundles', 'Ney-Source-Bundle-56.zip');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const now = Date.now();

const removed = [
  { moduleId: 'nova-streaming', dir: 'NOVA', zip: 'NovaStream-1.0.0-beta.5.zip', version: '1.0.0-beta.5' },
  { moduleId: 'cineregal-v1', dir: 'Cineregal', zip: 'CineRegal-1.0.0-beta.6.zip', version: '1.0.0-beta.6' }
];

// Rebuild the bundle: copy every entry of bundle 56 except the two removed ZIPs.
const tmp = fs.mkdtempSync('/tmp/bundle-remove-cr-nova-');
execFileSync('unzip', ['-q', previousBundle, '-d', tmp]);
const entries = fs.readdirSync(tmp);
for (const item of removed) {
  if (!entries.includes(item.zip)) throw new Error('bundle 56 is missing ' + item.zip);
  fs.rmSync(path.join(tmp, item.zip));
}
fs.rmSync(bundlePath, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundlePath, '.'], { cwd: tmp });
console.log('bundle entries:', fs.readdirSync(tmp).sort().join(' '));
fs.rmSync(tmp, { recursive: true, force: true });
const bundleSha = sha(bundlePath);

// repository.json: drop the two module entries, point the bundle to 57.
const repoPath = path.join(root, 'repository.json');
const repo = JSON.parse(fs.readFileSync(repoPath, 'utf8'));
const before = repo.modules.length;
repo.modules = repo.modules.filter((m) => !removed.some((r) => r.moduleId === m.moduleId));
if (repo.modules.length !== before - removed.length) throw new Error('expected to remove 2 modules from repository.json');
repo.publishedAtMs = now;
repo.bundle.version = bundleVersion;
repo.bundle.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/' + bundleName;
repo.bundle.packagePath = '/Raph-73/Source-FR/main/bundles/' + bundleName;
repo.bundle.sha256 = bundleSha;
fs.writeFileSync(repoPath, JSON.stringify(repo, null, 2) + '\n');

// catalogue.json: drop the same entries, retire their ZIPs, point to bundle 57.
const catPath = path.join(root, 'catalogue.json');
const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
const catBefore = cat.modules.length;
cat.modules = cat.modules.filter((m) => !removed.some((r) => m.file === 'Synthetiq-Module-Making-Kit/' + r.dir + '/dist/' + r.zip));
if (cat.modules.length !== catBefore - removed.length) throw new Error('expected to remove 2 modules from catalogue.json');
cat.bundleVersion = bundleVersion;
cat.bundleFile = 'bundles/' + bundleName;
cat.retiredPackages = cat.retiredPackages || [];
for (const item of removed) {
  const rel = 'Synthetiq-Module-Making-Kit/' + item.dir + '/dist/' + item.zip;
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw new Error('missing ZIP ' + rel);
  cat.retiredPackages.push({
    file: rel,
    moduleId: item.moduleId,
    version: item.version,
    sha256: sha(abs),
    retiredAtMs: now
  });
}
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');

console.log('repo modules:', repo.modules.map((m) => m.moduleId).join(', '));
console.log('cat modules:', cat.modules.length);
console.log('bundle version', bundleVersion, 'sha', bundleSha);
