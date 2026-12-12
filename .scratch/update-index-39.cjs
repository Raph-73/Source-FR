const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const now = Date.now();

const moduleFile = 'Synthetiq-Module-Making-Kit/SushiScan/dist/SushiScan-1.0.0-beta.2.zip';
const bundleFile = 'bundles/Ney-Source-Bundle-39.zip';
const moduleSha = sha(path.join(root, moduleFile));
const bundleSha = sha(path.join(root, bundleFile));
const moduleUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + moduleFile;
const bundleUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + bundleFile;
const iconUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/SushiScan/icon.png';

const changelog = '1.0.0-beta.2: Sushi Scan now shows its own logo (black disc, white ring, white italic HH mark) instead of the site webp logo. The parser and handlers are unchanged; the fixture suite still passes. Live access from this network is still blocked by the Cloudflare challenge.';
const previous = {
  file: 'Synthetiq-Module-Making-Kit/SushiScan/dist/SushiScan-1.0.0-beta.1.zip',
  version: '1.0.0-beta.1',
  sha256: 'f1c4f24659d2f29e97ff6c6fa11a7e5d2ae223bad9534568b9ae05b0c90294ac'
};

const repoPath = path.join(root, 'repository.json');
const repo = JSON.parse(fs.readFileSync(repoPath, 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = 39;
repo.bundle.packageUrl = bundleUrl;
repo.bundle.packagePath = '/Raph-73/Source-FR/main/' + bundleFile;
repo.bundle.sha256 = bundleSha;

const sushi = repo.modules.find((m) => m.moduleId === 'sushiscan-v1');
if (!sushi) throw new Error('SushiScan module missing from repository.json');
sushi.version = '1.0.0-beta.2';
sushi.packageUrl = moduleUrl;
sushi.packagePath = '/Raph-73/Source-FR/main/' + moduleFile;
sushi.sha256 = moduleSha;
sushi.publishedAtMs = now;
sushi.presentation.iconUrl = iconUrl;
if ((sushi.changelog || [])[0] !== changelog) sushi.changelog = [changelog, ...(sushi.changelog || [])];
fs.writeFileSync(repoPath, JSON.stringify(repo, null, 2) + '\n');

const catPath = path.join(root, 'catalogue.json');
const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
cat.bundleVersion = 39;
cat.bundleFile = bundleFile;
const catSushi = cat.modules.find((m) => /SushiScan-/.test(m.file || ''));
if (!catSushi) throw new Error('SushiScan module missing from catalogue.json');
catSushi.file = moduleFile;
catSushi.presentation.iconUrl = iconUrl;
if ((catSushi.changelog || [])[0] !== changelog) catSushi.changelog = [changelog, ...(catSushi.changelog || [])];
cat.retiredPackages = cat.retiredPackages || [];
if (!cat.retiredPackages.some((r) => r.file === previous.file)) {
  cat.retiredPackages.push({
    file: previous.file,
    moduleId: 'sushiscan-v1',
    version: previous.version,
    sha256: previous.sha256,
    retiredAtMs: now
  });
}
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');

console.log('publishedAtMs', now);
console.log('module sha256', moduleSha);
console.log('bundle sha256', bundleSha);
