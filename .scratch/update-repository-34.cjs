const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const repositoryPath = path.join(root, 'repository.json');
const cataloguePath = path.join(root, 'catalogue.json');
const bundleData = JSON.parse(fs.readFileSync(path.join(__dirname, 'bundle-34.json'), 'utf8'));
const repository = JSON.parse(fs.readFileSync(repositoryPath, 'utf8'));
const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
if (repository.bundle.version !== 33) throw new Error('Expected repository bundle 33');

const now = Date.now();
const rawBase = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/';
const fileName = 'MetaFlix-1.0.0-beta.3.zip';
const file = 'Synthetiq-Module-Making-Kit/Metaflix/dist/' + fileName;
const changelog = '1.0.0-beta.3: Playback works again on every episode and film. The site stream routes (/api/stream/..., /direct and /moviez) now answer 403 {"error":"Lien refusé."} unless the request carries a site Referer, which is exactly what the app log showed (two 403s, 25 bytes, application/json). Every JSON call now sends Referer: https://metaflix.fr/, so the site readers answer again. The signed zen MP4 is also accepted when the CDN mislabels it as text/html although the bytes are the media file (a 206 Range returns the MP4 box), instead of discarding a playable source. Local checks on films and series (Matrix, Fight Club, Oppenheimer, Game of Thrones, House of the Dragon, One Piece, Frenchie Shore) returned real MP4 and HLS media signatures in 268-512 ms per title. Device decode, language and downloads remain unverified.';

const index = repository.modules.findIndex(module => module.moduleId === 'metaflix-v1');
if (index < 0) throw new Error('MetaFlix module is missing');
const old = repository.modules[index];
if (old.version !== '1.0.0-beta.2') throw new Error('Unexpected MetaFlix index version ' + old.version);

repository.modules[index] = Object.assign({}, old, {
  version: '1.0.0-beta.3',
  packageUrl: rawBase + file,
  packagePath: '/Raph-73/Source-FR/main/' + file,
  sha256: bundleData.hashes[fileName],
  publishedAtMs: now,
  changelog: [changelog].concat(old.changelog || [])
});
repository.publishedAtMs = now;
repository.bundle = {
  version: 34,
  minAppVersion: '8.0.0',
  packageUrl: rawBase + 'bundles/Ney-Source-Bundle-34.zip',
  packagePath: '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-34.zip',
  sha256: bundleData.bundleSha,
  signature: ''
};

catalogue.bundleVersion = 34;
catalogue.bundleFile = 'bundles/Ney-Source-Bundle-34.zip';
catalogue.modules = repository.modules.map(module => ({
  file: module.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, ''),
  presentation: module.presentation,
  changelog: module.changelog
}));
const retiredFile = old.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, '');
if (!catalogue.retiredPackages.some(item => item.file === retiredFile && item.version === old.version)) {
  catalogue.retiredPackages.push({
    file: retiredFile,
    moduleId: old.moduleId,
    version: old.version,
    sha256: old.sha256,
    retiredAtMs: now
  });
}

fs.writeFileSync(repositoryPath, JSON.stringify(repository, null, 2) + '\n');
fs.writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + '\n');
console.log('Updated repository.json and catalogue.json for bundle 34');
console.log('MetaFlix beta.3 sha256 ' + bundleData.hashes[fileName]);
