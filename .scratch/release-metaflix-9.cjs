// Release MetaFlix 1.0.0-beta.9: package, rebuild the bundle, update both indexes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const version = '1.0.0-beta.9';
const bundleVersion = 54;
const moduleDir = path.join(root, 'Synthetiq-Module-Making-Kit/Metaflix');
const zipName = 'MetaFlix-' + version + '.zip';
const zipPath = path.join(moduleDir, 'dist', zipName);
const oldVersion = '1.0.0-beta.8';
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

const tmp = fs.mkdtempSync('/tmp/bundle-mf9-');
const previousBundle = path.join(root, 'bundles', 'Ney-Source-Bundle-53.zip');
execFileSync('unzip', ['-q', previousBundle, '-d', tmp]);
fs.rmSync(path.join(tmp, oldZipName), { force: true });
fs.copyFileSync(zipPath, path.join(tmp, zipName));
fs.rmSync(bundlePath, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundlePath, '.'], { cwd: tmp });
console.log('bundle entries:', fs.readdirSync(tmp).sort().join(' '));
fs.rmSync(tmp, { recursive: true, force: true });
const bundleSha = sha(bundlePath);

const changelog = "1.0.0-beta.9: Fixes the empty home on Apple TV (warning panel with Retry) while search and playback already worked. The home no longer waits on metaflix.live/status.json before asking the site: the built-in metaflix.app address is used at once and the directory is read only after a failure. The whole discoveryHome handler now fits in 5 s (home request 3 s, optional directory check 1.2 s, catalogue fallback 1.8 s) instead of up to 9 s, a second home call shares the running request, and the last good home is kept if the site fails. The home payload is trimmed to 10 sections and 12 cards per row (hero 8, top 10), about 35 KB instead of 61 KB, close to the size of the modules that already load on Apple TV. Episodes and films now declare their language flags (dubAvailable=true, subAvailable=false) and details carry languages ['VF'], episodeCount and isMovie; MetaFlix publishes VF only, the site has no VOSTFR edition. Local checks: live home 10 sections under 5 s with a smaller payload, home forced to fail still falls back to the catalogue, a dead directory no longer delays home, episodes flags and Matrix/Breaking Bad metadata are correct, and stream resolution is unchanged.";
const changelogFr = "1.0.0-beta.9 : corrige l'accueil vide sur Apple TV (panneau d'avertissement avec Retry) alors que la recherche et la lecture fonctionnaient deja. L'accueil n'attend plus metaflix.live/status.json avant d'interroger le site : l'adresse metaflix.app integree est utilisee tout de suite et l'annuaire n'est lu qu'apres un echec. Le traitement discoveryHome tient maintenant en 5 s (requete accueil 3 s, verification annuaire 1,2 s, repli catalogue 1,8 s) au lieu de 9 s au plus, un second appel accueil partage la requete en cours et le dernier bon accueil est conserve si le site echoue. La reponse d'accueil est reduite a 10 sections et 12 cartes par rang (hero 8, top 10), environ 35 Ko au lieu de 61 Ko. Les episodes et films declarent leurs langues (dubAvailable=true, subAvailable=false) et les fiches portent languages ['VF'], episodeCount et isMovie ; MetaFlix ne publie que la VF, le site n'a pas d'edition VOSTFR. Verifications locales : accueil reel 10 sections en moins de 5 s, accueil force en echec avec repli catalogue, annuaire mort sans delai sur l'accueil, drapeaux des episodes et metadonnees Matrix/Breaking Bad corrects, resolution des flux inchangee.";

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
