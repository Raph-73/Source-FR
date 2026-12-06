const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const repositoryPath = path.join(root, 'repository.json');
const cataloguePath = path.join(root, 'catalogue.json');
const bundleData = JSON.parse(fs.readFileSync(path.join(__dirname, 'bundle-32.json'), 'utf8'));
const repository = JSON.parse(fs.readFileSync(repositoryPath, 'utf8'));
const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
if (repository.bundle.version !== 30) throw new Error('Expected repository bundle 30');

const now = Date.now();
const rawBase = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/';
const specs = [
  {
    folder: 'SportingStream',
    file: 'Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-1.0.0-beta.3.zip',
    packageName: 'SportingStream-1.0.0-beta.3.zip',
    changelog: '1.0.0-beta.3: The Live tab now accepts the URL-resolved channel and programme ids used by the app, opts in to the response-size cap required by the 172 KB public snapshot, and keeps a 31-channel embedded fallback when the source is unavailable. Channels and Schedule are populated together: up to 36 upcoming programmes in the next 48 h are returned as dated events, time labels no longer repeat the hour, and live episode rows carry the fuller id/href/seriesId schema. Locally liveHome returned 31 channels plus upcoming events, all tested resolved-id forms opened their fiche, a programme fiche resolved its stream, the offline fallback returned 31 channels, and 3/3 sampled HLS routes carried mpeg-ts. Physical-device Live-tab rendering and playback remain unverified.'
  },
  {
    folder: 'PoseidonScan',
    file: 'Synthetiq-Module-Making-Kit/PoseidonScan/dist/PoseidonScan-1.0.0-beta.1.zip',
    packageName: 'PoseidonScan-1.0.0-beta.1.zip',
    changelog: '1.0.0-beta.1: New Poseidon Scan image module for the public French manga/manhwa catalogue. Search pagination, JSON-LD synopsis and portrait covers, free chapters in ascending order, direct chapter images sorted by their published order, and catalogue discovery are implemented. Premium chapters still inside their premium window are excluded and extractImages repeats the access check from the chapter page before returning any page. Local checks passed on Pick Me Up (227 free chapters, chapters 1 and 2, real first/last image bytes, locked chapter 229 refused) and One Piece (1,207 currently free chapter entries, chapter 1 with 58 images); discovery and pagination had no duplicates. Physical-device reader rendering remains unverified.'
  },
  {
    folder: 'NovelFrance',
    file: 'Synthetiq-Module-Making-Kit/NovelFrance/dist/NovelFrance-1.0.0-beta.1.zip',
    packageName: 'NovelFrance-1.0.0-beta.1.zip',
    changelog: '1.0.0-beta.1: New NovelFrance text module for the public French web/light-novel catalogue. Search pagination, novel details and covers, complete free chapter lists, ordered paragraph text and catalogue discovery are implemented. Premium chapters are omitted until freeAt has passed, and extractText repeats that access check before reading paragraphs; the site advertising paragraph is removed. NovelFrance is declared as text because its public chapter API returns paragraphs rather than page images. Local live checks passed on Solo Leveling (270 chapters, chapters 1 and 2, real cover bytes, clean ordered text) and Shadow Slave (3,257 paginated chapters from source chapter 0); discovery had no seed duplicates, mocked null/future/past freeAt cases behaved correctly, and direct explicit-metadata access was refused. Physical-device text reading remains unverified.'
  }
];

function readManifest(folder) {
  return JSON.parse(fs.readFileSync(path.join(root, 'Synthetiq-Module-Making-Kit', folder, 'module.json'), 'utf8'));
}

function indexEntry(spec, manifest) {
  return {
    moduleId: manifest.id,
    moduleFamilyId: manifest.moduleFamilyId,
    moduleIdentity: manifest.moduleIdentity,
    moduleIdentityNumber: manifest.moduleIdentityNumber,
    contentType: manifest.contentType,
    version: manifest.moduleVersion,
    minAppVersion: '8.0.0',
    packageUrl: rawBase + spec.file,
    packagePath: '/Raph-73/Source-FR/main/' + spec.file,
    sha256: bundleData.hashes[spec.packageName],
    publishedAtMs: now,
    changelog: [spec.changelog],
    presentation: manifest.presentation,
    signature: ''
  };
}

const oldSporting = repository.modules.find(module => module.moduleId === 'sportingstream-v1');
if (!oldSporting || oldSporting.version !== '1.0.0-beta.2') throw new Error('Unexpected SportingStream index version');
const kept = repository.modules.filter(module => module.moduleId !== 'sportingstream-v1');
for (const spec of specs) kept.push(indexEntry(spec, readManifest(spec.folder)));
repository.modules = kept;
repository.publishedAtMs = now;
repository.bundle = {
  version: 32,
  minAppVersion: '8.0.0',
  packageUrl: rawBase + 'bundles/Ney-Source-Bundle-32.zip',
  packagePath: '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-32.zip',
  sha256: bundleData.bundleSha,
  signature: ''
};

catalogue.bundleVersion = 32;
catalogue.bundleFile = 'bundles/Ney-Source-Bundle-32.zip';
catalogue.modules = repository.modules.map(module => ({
  file: module.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, ''),
  presentation: module.presentation,
  changelog: module.changelog
}));
const retiredPath = oldSporting.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, '');
if (!catalogue.retiredPackages.some(item => item.file === retiredPath && item.version === oldSporting.version)) {
  catalogue.retiredPackages.push({
    file: retiredPath,
    moduleId: oldSporting.moduleId,
    version: oldSporting.version,
    sha256: oldSporting.sha256,
    retiredAtMs: now
  });
}

fs.writeFileSync(repositoryPath, JSON.stringify(repository, null, 2) + '\n');
fs.writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + '\n');
console.log('Updated local repository and catalogue for bundle 32 at ' + new Date(now).toISOString());
