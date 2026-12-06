const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const repositoryPath = path.join(root, 'repository.json');
const cataloguePath = path.join(root, 'catalogue.json');
const bundleData = JSON.parse(fs.readFileSync(path.join(__dirname, 'bundle-36.json'), 'utf8'));
const repository = JSON.parse(fs.readFileSync(repositoryPath, 'utf8'));
const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
if (repository.bundle.version !== 35) throw new Error('Expected repository bundle 35');

const now = Date.now();
const rawBase = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/';

const updates = [
  {
    moduleId: 'mugiwara-v1',
    version: '1.0.0-beta.11',
    file: 'Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.11.zip',
    changelog: '1.0.0-beta.11: Aligns the episode shape with the modules whose VF/VOSTFR choice already works in the app. Every episode and film now always carries boolean subAvailable/dubAvailable (season-level fallback when exact rows cannot be read), an episodeNumber field, and isMovie on films. extractDetails now exposes the title language set (languages: VOSTFR/VF), episodeCount and isMovie, and the manifest declares config.language/contentLanguage plus config.presentation alongside the existing top-level presentation. Local checks: One Piece 1215 episodes with 0 missing flags (1154 both, 61 VOSTFR only; S12 VOSTFR only), Your Name film flagged both and isMovie true, VOSTFR and VF streams both resolve. Apple TV confirmation still requires a device test.'
  }
];

for (const update of updates) {
  const index = repository.modules.findIndex(module => module.moduleId === update.moduleId);
  if (index < 0) throw new Error(update.moduleId + ' module is missing');
  const old = repository.modules[index];
  if (old.version === update.version) throw new Error(update.moduleId + ' already at ' + update.version);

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

  repository.modules[index] = Object.assign({}, old, {
    version: update.version,
    packageUrl: rawBase + update.file,
    packagePath: '/Raph-73/Source-FR/main/' + update.file,
    sha256: bundleData.hashes[path.basename(update.file)],
    publishedAtMs: now,
    changelog: [update.changelog].concat(old.changelog || [])
  });
}

repository.publishedAtMs = now;
repository.bundle = {
  version: 36,
  minAppVersion: '8.0.0',
  packageUrl: rawBase + 'bundles/Ney-Source-Bundle-36.zip',
  packagePath: '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-36.zip',
  sha256: bundleData.bundleSha,
  signature: ''
};

catalogue.bundleVersion = 36;
catalogue.bundleFile = 'bundles/Ney-Source-Bundle-36.zip';
catalogue.modules = repository.modules.map(module => ({
  file: module.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, ''),
  presentation: module.presentation,
  changelog: module.changelog
}));

fs.writeFileSync(repositoryPath, JSON.stringify(repository, null, 2) + '\n');
fs.writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + '\n');
console.log('Updated repository.json and catalogue.json for bundle 36');
for (const update of updates) {
  console.log(update.moduleId, update.version, bundleData.hashes[path.basename(update.file)]);
}
