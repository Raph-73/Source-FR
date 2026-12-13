// Release SportingStream 1.0.0-beta.5: bump, package, rebuild the bundle, update both indexes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const version = '1.0.0-beta.5';
const bundleVersion = 42;
const moduleDir = path.join(root, 'Synthetiq-Module-Making-Kit/SportingStream');
const zipName = 'SportingStream-' + version + '.zip';
const zipPath = path.join(moduleDir, 'dist', zipName);
const oldZipName = 'SportingStream-1.0.0-beta.4.zip';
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

const tmp = fs.mkdtempSync('/tmp/bundle-ss-');
execFileSync('unzip', ['-q', path.join(root, 'bundles/Ney-Source-Bundle-41.zip'), '-d', tmp]);
fs.rmSync(path.join(tmp, oldZipName), { force: true });
fs.copyFileSync(zipPath, path.join(tmp, zipName));
fs.rmSync(bundlePath, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundlePath, '.'], { cwd: tmp });
console.log('bundle entries:', fs.readdirSync(tmp).sort().join(' '));
const bundleSha = sha(bundlePath);

const changelog = '1.0.0-beta.5: The Live tab no longer empties itself after playback. The tab is asked again the moment the player closes, while the site is still busy with the stream session and can be slow, rate-limiting or offline, so liveHome now answers at once from the public snapshot it already holds and refreshes behind it; a cold tab waits at most 3.5 s and then uses the last snapshot or the embedded 31-channel table, and the handler never returns an empty list. The home rows use the same fallback, so a 429 after playback no longer blanks the module. Measured locally with the kit runtime (app-like fetch): live tab 854 ms cold, 18 ms warm and 10 ms right after playback, 56 entries (31 channels + 25 events) each time; 3 ms and 31 channels when the site answers 429, 11 ms keeping the 56 entries when 429 arrives after the cache expired, 3.5 s on a stalled site then 56 entries on the next open once the background refresh lands. Playback, tokens and the anti-adblock session are unchanged. The module checker still samples 2 of 3 stream routes (a mirror answers 403) exactly as with beta.4, an external condition; the Live tab after playback still needs a phone confirmation.';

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
  version: '1.0.0-beta.4',
  sha256: oldZipSha,
  retiredAtMs: now
}]);
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');

console.log('module sha', moduleSha);
console.log('bundle sha', bundleSha);
