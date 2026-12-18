// Release SportingStream 1.0.0-beta.8: bump, package, rebuild the bundle, update both indexes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const version = '1.0.0-beta.8';
const bundleVersion = 47;
const moduleDir = path.join(root, 'Synthetiq-Module-Making-Kit/SportingStream');
const zipName = 'SportingStream-' + version + '.zip';
const zipPath = path.join(moduleDir, 'dist', zipName);
const oldVersion = '1.0.0-beta.7';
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

const tmp = fs.mkdtempSync('/tmp/bundle-ss8-');
const previousBundle = path.join(root, 'bundles', 'Ney-Source-Bundle-46.zip');
execFileSync('unzip', ['-q', previousBundle, '-d', tmp]);
fs.rmSync(path.join(tmp, oldZipName), { force: true });
fs.copyFileSync(zipPath, path.join(tmp, zipName));
fs.rmSync(bundlePath, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundlePath, '.'], { cwd: tmp });
console.log('bundle entries:', fs.readdirSync(tmp).sort().join(' '));
const bundleSha = sha(bundlePath);

const changelog = '1.0.0-beta.8: Fixes "Video failed to start" on device. The module used to hand the player the routes returned by /api/stream without checking them: the northlive proxy routes (northlive.lol and node2-4.northlive.lol) answer HTTP 403 because their partner tokens are stale, so the player stopped at once with startup attempts=0. The xstream player page is now read with a 10 s timeout and a 4 MB body cap (its signed links sit near the end of a ~650 KB page), all its HLS mirrors (up to five) are collected instead of two, and every candidate route is checked from the device with a small Range GET before extractStreamUrl returns it. Dead routes (403/404 or HTML) are dropped, verified playlists (candyshop.st edges) come first, and at most three sources are returned. When no route can be read, the module now throws an explicit French message instead of handing a dead URL to the player. Local checks: CANAL FOOT (1), CANAL+ SPORT 360 (3) and CANAL+ (4) returned 3 verified candyshop HLS sources whose first segment sampled as mpeg-ts; the northlive-only channels TF1 (20) and INFOSPORT+ (32) now report the explicit error. Device playback remains unverified.';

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
