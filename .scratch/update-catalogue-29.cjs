const fs = require('fs');
const repo = JSON.parse(fs.readFileSync('repository.json', 'utf8'));
const cat = JSON.parse(fs.readFileSync('catalogue.json', 'utf8'));
const at = repo.publishedAtMs;

cat.bundleVersion = repo.bundle.version;
cat.bundleFile = 'bundles/Ney-Source-Bundle-29.zip';
cat.minAppVersion = repo.bundle.minAppVersion;

function entry(moduleId) {
  const m = repo.modules.find(x => x.moduleId === moduleId);
  return {
    file: m.packagePath.replace(/^\//, ''),
    presentation: m.presentation,
    changelog: m.changelog
  };
}

const mug = cat.modules.find(m => m.file.indexOf('/Mugiwara/') !== -1);
mug.file = 'Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.9.zip';
mug.presentation = entry('mugiwara-v1').presentation;
mug.changelog = entry('mugiwara-v1').changelog;

if (!cat.modules.some(m => m.file.indexOf('/SportingStream/') !== -1)) {
  cat.modules.push(entry('sportingstream-v1'));
}

cat.retiredPackages.push({
  file: 'Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.8.zip',
  moduleId: 'mugiwara-v1',
  version: '1.0.0-beta.8',
  sha256: '7a44cb09980f486b19c0ea929a4465a14792f5f4e66df22c574c61286367c0ea',
  retiredAtMs: at
});

fs.writeFileSync('catalogue.json', JSON.stringify(cat, null, 2) + '\n');
console.log('catalogue updated', cat.bundleVersion, cat.modules.length, 'modules', cat.retiredPackages.length, 'retired');
