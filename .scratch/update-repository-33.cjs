const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const repositoryPath = path.join(root, 'repository.json');
const cataloguePath = path.join(root, 'catalogue.json');
const bundleData = JSON.parse(fs.readFileSync(path.join(__dirname, 'bundle-33.json'), 'utf8'));
const repository = JSON.parse(fs.readFileSync(repositoryPath, 'utf8'));
const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
if (repository.bundle.version !== 32) throw new Error('Expected repository bundle 32');

const now = Date.now();
const rawBase = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/';
const folder = 'PoseidonScan';
const file = 'Synthetiq-Module-Making-Kit/PoseidonScan/dist/PoseidonScan-1.0.0-beta.2.zip';
const packageName = 'PoseidonScan-1.0.0-beta.2.zip';
const changelog = '1.0.0-beta.2: Fix missing catalogue covers by using the canonical /api/covers/<slug> route instead of fragile storage filenames. The previous filenames returned 404 for 153 titles with apostrophes or special characters. All 814 catalogue cards now use the slug route, every slug URL returned real image bytes in local checks, sampled formerly broken titles passed in search and details, and the reader regression suite still passed. Physical-device rendering remains unverified.';
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'Synthetiq-Module-Making-Kit', folder, 'module.json'), 'utf8'));

const moduleIndex = repository.modules.findIndex(module => module.moduleId === 'poseidon-scans-v1');
if (moduleIndex < 0) throw new Error('Poseidon Scan module is missing');
const oldPoseidon = repository.modules[moduleIndex];
if (oldPoseidon.version !== '1.0.0-beta.1') throw new Error('Unexpected Poseidon Scan index version');
if (manifest.moduleVersion !== '1.0.0-beta.2') throw new Error('Unexpected Poseidon Scan manifest version');

repository.modules[moduleIndex] = {
  moduleId: manifest.id,
  moduleFamilyId: manifest.moduleFamilyId,
  moduleIdentity: manifest.moduleIdentity,
  moduleIdentityNumber: manifest.moduleIdentityNumber,
  contentType: manifest.contentType,
  version: manifest.moduleVersion,
  minAppVersion: '8.0.0',
  packageUrl: rawBase + file,
  packagePath: '/Raph-73/Source-FR/main/' + file,
  sha256: bundleData.hashes[packageName],
  publishedAtMs: now,
  changelog: [changelog].concat(oldPoseidon.changelog || []),
  presentation: manifest.presentation,
  signature: ''
};
repository.publishedAtMs = now;
repository.bundle = {
  version: 33,
  minAppVersion: '8.0.0',
  packageUrl: rawBase + 'bundles/Ney-Source-Bundle-33.zip',
  packagePath: '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-33.zip',
  sha256: bundleData.bundleSha,
  signature: ''
};

catalogue.bundleVersion = 33;
catalogue.bundleFile = 'bundles/Ney-Source-Bundle-33.zip';
catalogue.modules = repository.modules.map(module => ({
  file: module.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, ''),
  presentation: module.presentation,
  changelog: module.changelog
}));
const retiredPath = oldPoseidon.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, '');
if (!catalogue.retiredPackages.some(item => item.file === retiredPath && item.version === oldPoseidon.version)) {
  catalogue.retiredPackages.push({
    file: retiredPath,
    moduleId: oldPoseidon.moduleId,
    version: oldPoseidon.version,
    sha256: oldPoseidon.sha256,
    retiredAtMs: now
  });
}

fs.writeFileSync(repositoryPath, JSON.stringify(repository, null, 2) + '\n');
fs.writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + '\n');
console.log('Updated local repository and catalogue for bundle 33 at ' + new Date(now).toISOString());
