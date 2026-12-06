const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const repositoryPath = path.join(root, 'repository.json');
const cataloguePath = path.join(root, 'catalogue.json');
const bundleData = JSON.parse(fs.readFileSync(path.join(__dirname, 'bundle-35.json'), 'utf8'));
const repository = JSON.parse(fs.readFileSync(repositoryPath, 'utf8'));
const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
if (repository.bundle.version !== 34) throw new Error('Expected repository bundle 34');

const now = Date.now();
const rawBase = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/';

const updates = [
  {
    moduleId: 'mugiwara-v1',
    version: '1.0.0-beta.10',
    file: 'Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.10.zip',
    changelog: '1.0.0-beta.10: The VF/VOSTFR choice is now offered per episode, not per season. The app reads subAvailable/dubAvailable on each episode, so a season that lists VF no longer promises VF on an episode the dub has not reached. Completed seasons are read from the same language host rows playback uses; airing seasons use the public episodes-script feed for each language; films take their flags from the film page language rows. Measured on One Piece: S10 lists 211 of 222 episodes in VF, S11 52 of 74, S12 is VOSTFR only, and 14 of 17 films have a French audio reader, while S1-S9 remain complete in both languages (1215 entries, 0 missing flags, 381-478 ms). Episode counts, titles, markers and playback are unchanged.'
  },
  {
    moduleId: 'metaflix-v1',
    version: '1.0.0-beta.4',
    file: 'Synthetiq-Module-Making-Kit/Metaflix/dist/MetaFlix-1.0.0-beta.4.zip',
    changelog: '1.0.0-beta.4: Home no longer falls back to "Could not load home results" when /api/home answers an unexpected shape or runs late on the device. The body is now accepted as a parsed array, JSON text, an object under sections/data/results/items, or one section per key, so a transport difference cannot blank the home screen. /api/home keeps a 4 s budget inside the 8 s discovery limit, and if it fails or yields no section the module builds Tendances, Films populaires and Series populaires from the public /api/catalog route in parallel. Local tests returned 12 sections in about 70 ms and still returned 3 fallback sections when /api/home was forced to time out or answer HTML/500. Apple TV confirmation still requires a device test.'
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
  version: 35,
  minAppVersion: '8.0.0',
  packageUrl: rawBase + 'bundles/Ney-Source-Bundle-35.zip',
  packagePath: '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-35.zip',
  sha256: bundleData.bundleSha,
  signature: ''
};

catalogue.bundleVersion = 35;
catalogue.bundleFile = 'bundles/Ney-Source-Bundle-35.zip';
catalogue.modules = repository.modules.map(module => ({
  file: module.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, ''),
  presentation: module.presentation,
  changelog: module.changelog
}));

fs.writeFileSync(repositoryPath, JSON.stringify(repository, null, 2) + '\n');
fs.writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + '\n');
console.log('Updated repository.json and catalogue.json for bundle 35');
for (const update of updates) {
  console.log(update.moduleId, update.version, bundleData.hashes[path.basename(update.file)]);
}
