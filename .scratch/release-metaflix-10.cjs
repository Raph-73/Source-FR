// Release MetaFlix 1.0.0-beta.10: package, rebuild the bundle, update both indexes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const version = '1.0.0-beta.10';
const bundleVersion = 55;
const moduleDir = path.join(root, 'Synthetiq-Module-Making-Kit/Metaflix');
const zipName = 'MetaFlix-' + version + '.zip';
const zipPath = path.join(moduleDir, 'dist', zipName);
const oldVersion = '1.0.0-beta.9';
const oldZipName = 'MetaFlix-' + oldVersion + '.zip';
const oldZipPath = path.join(moduleDir, 'dist', oldZipName);
const bundleName = 'Ney-Source-Bundle-' + bundleVersion + '.zip';
const bundlePath = path.join(root, 'bundles', bundleName);
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const now = Date.now();
const oldZipSha = sha(oldZipPath);
const iconUrl = 'https://metaflix.app/apple-touch-icon.png';

const manifestPath = path.join(moduleDir, 'module.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
manifest.moduleVersion = version;
manifest.version = version;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const out = execFileSync('node', [
  path.join(root, 'Synthetiq-Module-Making-Kit/templates/package.cjs'),
  '--dir', moduleDir, '--version', version, '--identity', 'SP-VID-9007-METAFLIX', '--number', '9007'
], { encoding: 'utf8' });
console.log(out.trim());
const moduleSha = sha(zipPath);

const tmp = fs.mkdtempSync('/tmp/bundle-mf10-');
const previousBundle = path.join(root, 'bundles', 'Ney-Source-Bundle-54.zip');
execFileSync('unzip', ['-q', previousBundle, '-d', tmp]);
fs.rmSync(path.join(tmp, oldZipName), { force: true });
fs.copyFileSync(zipPath, path.join(tmp, zipName));
fs.rmSync(bundlePath, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundlePath, '.'], { cwd: tmp });
console.log('bundle entries:', fs.readdirSync(tmp).sort().join(' '));
fs.rmSync(tmp, { recursive: true, force: true });
const bundleSha = sha(bundlePath);

const changelog = "1.0.0-beta.10: Another fix for the empty home on Apple TV (warning panel with Retry) while search and playback work. The home now uses the same shape as the two modules that already load on Apple TV (Franime, Mugiwara): only the hero and poster styles (no top10 row), 6 sections, 6 hero cards with a short synopsis and 10 cards per row, about 17 KB instead of 32 KB. Every fetch also passes maxBytesHint (256 KB for JSON, 1 MB for text), which the app runtime uses as its response-size cap. The beta.9 safeguards stay: built-in metaflix.app address used at once, 5 s budget, shared in-flight home request, last good home kept, and the catalogue fallback (now 10/8/8 poster cards) when /api/home fails or is empty. Local checks: live home 6 sections in 0.3 s with 17.5 KB, hero cards carry a synopsis, home forced to fail still returns the 3 poster fallback rows, dead directory adds no delay, card metadata and search are unchanged. Apple TV confirmation still requires a device test.";
const changelogFr = "1.0.0-beta.10 : autre correctif pour l'accueil vide sur Apple TV (panneau d'avertissement avec Retry) alors que la recherche et la lecture fonctionnent. L'accueil reprend la forme des deux modules qui s'affichent deja sur Apple TV (Franime, Mugiwara) : seulement les styles hero et poster (plus de rang top10), 6 sections, 6 cartes hero avec un court synopsis et 10 cartes par rang, environ 17 Ko au lieu de 32 Ko. Chaque requete passe aussi maxBytesHint (256 Ko pour le JSON, 1 Mo pour le texte), la limite de taille de reponse lue par l'application. Les protections de la beta.9 restent : adresse metaflix.app integree utilisee tout de suite, budget de 5 s, requete d'accueil partagee, dernier bon accueil conserve et repli catalogue (maintenant 10/8/8 cartes poster) si /api/home echoue ou revient vide. Verifications locales : accueil reel 6 sections en 0,3 s avec 17,5 Ko, cartes hero avec synopsis, accueil force en echec avec les 3 rangs poster de repli, annuaire mort sans delai, metadonnees des cartes et recherche inchangees. La confirmation Apple TV demande encore un essai sur l'appareil.";

const repoPath = path.join(root, 'repository.json');
const repo = JSON.parse(fs.readFileSync(repoPath, 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = bundleVersion;
repo.bundle.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/' + bundleName;
repo.bundle.packagePath = '/Raph-73/Source-FR/main/bundles/' + bundleName;
repo.bundle.sha256 = bundleSha;
const repoModule = repo.modules.find((m) => m.moduleId === 'metaflix-v1');
repoModule.version = version;
repoModule.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/Metaflix/dist/' + zipName;
repoModule.packagePath = '/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/Metaflix/dist/' + zipName;
repoModule.sha256 = moduleSha;
repoModule.publishedAtMs = now;
repoModule.presentation.iconUrl = iconUrl;
repoModule.presentation.language = 'Francais (VF)';
repoModule.presentation.languages = ['dub'];
repoModule.changelog = [changelog].concat(repoModule.changelog || []);
fs.writeFileSync(repoPath, JSON.stringify(repo, null, 2) + '\n');

const catPath = path.join(root, 'catalogue.json');
const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
cat.bundleVersion = bundleVersion;
cat.bundleFile = 'bundles/' + bundleName;
for (const entry of cat.modules) {
  if (entry.file && entry.file.indexOf('MetaFlix') !== -1) {
    entry.file = 'Synthetiq-Module-Making-Kit/Metaflix/dist/' + zipName;
    entry.presentation.iconUrl = iconUrl;
    entry.presentation.language = 'Francais (VF)';
    entry.presentation.languages = ['dub'];
    entry.changelog = [changelog].concat(entry.changelog || []);
  }
}
cat.retiredPackages = (cat.retiredPackages || []).concat([{
  file: 'Synthetiq-Module-Making-Kit/Metaflix/dist/' + oldZipName,
  moduleId: 'metaflix-v1',
  version: oldVersion,
  sha256: oldZipSha,
  retiredAtMs: now
}]);
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');

console.log('module sha', moduleSha);
console.log('bundle sha', bundleSha);
