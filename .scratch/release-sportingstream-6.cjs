// Release SportingStream 1.0.0-beta.6: bump, package, rebuild the bundle, update both indexes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const version = '1.0.0-beta.6';
const bundleVersion = 43;
const moduleDir = path.join(root, 'Synthetiq-Module-Making-Kit/SportingStream');
const zipName = 'SportingStream-' + version + '.zip';
const zipPath = path.join(moduleDir, 'dist', zipName);
const oldVersion = '1.0.0-beta.5';
const oldZipName = 'SportingStream-' + oldVersion + '.zip';
const oldZipPath = path.join(moduleDir, 'dist', oldZipName);
const bundleName = 'Ney-Source-Bundle-' + bundleVersion + '.zip';
const bundlePath = path.join(root, 'bundles', bundleName);
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const now = Date.now();
const oldZipSha = sha(oldZipPath);

const manifestPath = path.join(moduleDir, 'module.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
manifest.moduleVersion = version;
manifest.version = version;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const out = execFileSync('node', [
  path.join(root, 'Synthetiq-Module-Making-Kit/templates/package.cjs'),
  '--dir', moduleDir, '--version', version, '--identity', 'SP-VID-9008-SPORTINGSTREAM', '--number', '9008'
], { encoding: 'utf8' });
console.log(out.trim());
const moduleSha = sha(zipPath);

const tmp = fs.mkdtempSync('/tmp/bundle-ss6-');
const previousBundle = path.join(root, 'bundles', 'Ney-Source-Bundle-42.zip');
execFileSync('unzip', ['-q', previousBundle, '-d', tmp]);
fs.rmSync(path.join(tmp, oldZipName), { force: true });
fs.copyFileSync(zipPath, path.join(tmp, zipName));
fs.rmSync(bundlePath, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundlePath, '.'], { cwd: tmp });
console.log('bundle entries:', fs.readdirSync(tmp).sort().join(' '));
const bundleSha = sha(bundlePath);

const changelog = '1.0.0-beta.6: Home rows and the Live tab no longer wait on the site. Both screens are asked again the moment the player closes, when the site can be slow or rate-limiting, and the app gives them a much shorter budget than search, which kept working while home and Live stayed blank. They now answer in at most 1.5 s from the snapshot already in memory or from the published 31-channel table, and a refresh in the background fills the full listing for the next visit. discoveryHome also falls back to a single channel row instead of an empty result, and liveHome cannot fail: both wrap their work. Measured with the kit runtime: normal site, home 79 ms with 6 rows and Live 864 ms with 56 entries; site stalled, home and Live 1.5 s with 31 channels; site answering 429, both under 2 ms with 31 channels. Search, fiches, playback, tokens and the anti-adblock session are unchanged. If the app still shows an empty home right after this update, close it completely once: the app can keep the empty home it cached during playback.';

const repoPath = path.join(root, 'repository.json');
const repo = JSON.parse(fs.readFileSync(repoPath, 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = bundleVersion;
repo.bundle.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/' + bundleName;
repo.bundle.packagePath = '/Raph-73/Source-FR/main/bundles/' + bundleName;
repo.bundle.sha256 = bundleSha;
const repoModule = repo.modules.find((m) => m.moduleId === 'sportingstream-v1');
repoModule.version = version;
repoModule.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/SportingStream/dist/' + zipName;
repoModule.packagePath = '/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/SportingStream/dist/' + zipName;
repoModule.sha256 = moduleSha;
repoModule.publishedAtMs = now;
repoModule.changelog = [changelog].concat(repoModule.changelog || []);
fs.writeFileSync(repoPath, JSON.stringify(repo, null, 2) + '\n');

const catPath = path.join(root, 'catalogue.json');
const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
cat.bundleVersion = bundleVersion;
cat.bundleFile = 'bundles/' + bundleName;
for (const entry of cat.modules) {
  if (entry.file && entry.file.indexOf('SportingStream') !== -1) {
    entry.file = 'Synthetiq-Module-Making-Kit/SportingStream/dist/' + zipName;
    entry.changelog = [changelog].concat(entry.changelog || []);
  }
}
cat.retiredPackages = (cat.retiredPackages || []).concat([{
  file: 'Synthetiq-Module-Making-Kit/SportingStream/dist/' + oldZipName,
  moduleId: 'sportingstream-v1',
  version: oldVersion,
  sha256: oldZipSha,
  retiredAtMs: now
}]);
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');

console.log('module sha', moduleSha);
console.log('bundle sha', bundleSha);
