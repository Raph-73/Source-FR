// Release MetaFlix 1.0.0-beta.11: package, rebuild the bundle, update both indexes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const version = '1.0.0-beta.11';
const bundleVersion = 56;
const moduleDir = path.join(root, 'Synthetiq-Module-Making-Kit/Metaflix');
const zipName = 'MetaFlix-' + version + '.zip';
const zipPath = path.join(moduleDir, 'dist', zipName);
const oldVersion = '1.0.0-beta.10';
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
manifest.description = "Catalogue public MetaFlix (metaflix.app, adresse officielle publiee par metaflix.live) : films, series et animés en VF, recherche par titre, fiches detaillees et saisons/episodes via l'API du site, et accueil sections (tendances, nouveautes, films populaires, series populaires). L'adresse du site est relue depuis metaflix.live/status.json (metaflix.app par defaut), car les anciens domaines metaflix.fr et metaflix.cc ont ete abandonnes. Lecture : le lecteur MetaFlix remet un MP4 signe sur CDN ; il est verifie par une requete d'un octet et reste le flux par defaut quand le site le prefere. Le Referer du site n'est envoye qu'a son propre domaine, car le CDN repond 403 a un Referer etranger. Un second flux HLS (/api/v/), avec pistes audio fr et en et sous-titres VTT du site, sert d'alternative et devient le defaut quand le MP4 est signale lourd, en qualite reduite ou en audio mixte. Le lecteur partenaire moviez n'est tente qu'en dernier recours. Les marqueurs d'intro du site sont transmis, les listes sont mises en cache et une limite HTTP 429 est signalee par un message de reprise. Le site ne publie que la VF (aucune edition VOSTFR) : les episodes et films sont marques dubAvailable=true et subAvailable=false. Accueil construit uniquement avec les petites pages catalogue (environ 3,8 Ko chacune, objet JSON) et non /api/home (62 Ko, tableau JSON) : 4 rangs poster, 10/10/8/8 cartes, environ 10 Ko, sans attendre l'annuaire metaflix.live, pour les builds Apple TV qui plafonnent la taille des reponses.";
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const out = execFileSync('node', [
  path.join(root, 'Synthetiq-Module-Making-Kit/templates/package.cjs'),
  '--dir', moduleDir, '--version', version, '--identity', 'SP-VID-9007-METAFLIX', '--number', '9007'
], { encoding: 'utf8' });
console.log(out.trim());
const moduleSha = sha(zipPath);

const tmp = fs.mkdtempSync('/tmp/bundle-mf11-');
const previousBundle = path.join(root, 'bundles', 'Ney-Source-Bundle-55.zip');
execFileSync('unzip', ['-q', previousBundle, '-d', tmp]);
fs.rmSync(path.join(tmp, oldZipName), { force: true });
fs.copyFileSync(zipPath, path.join(tmp, zipName));
fs.rmSync(bundlePath, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundlePath, '.'], { cwd: tmp });
console.log('bundle entries:', fs.readdirSync(tmp).sort().join(' '));
fs.rmSync(tmp, { recursive: true, force: true });
const bundleSha = sha(bundlePath);

const changelog = "1.0.0-beta.11: Home fix for Apple TV. The previous home read /api/home, a single 62 KB JSON array. Every other route the module calls for search, details, episodes and playback returns a JSON object under 10 KB, and those work on the Apple TV. An Apple TV app build caps responses below 62 KB and ignores maxBytesHint, so /api/home fails there while the same module works on iPhone. The home is now built only from /api/catalog pages (3.8 KB each, JSON object): four poster rows, 10 cards for Tendances, 10 for Nouveautes, 8 for Films populaires and 8 for Series populaires, about 10 KB in all. Two rows are loaded at a time, the built-in metaflix.app host is used at once, the last good home is kept, and the address directory is read only when the catalogue itself fails. /api/home is no longer requested anywhere. Local checks: live home 4 poster rows in under 2 s, payload about 10 KB, every catalogue request under 4 KB, search, details, episodes and streams unchanged. Apple TV confirmation still requires a device test.";
const changelogFr = "1.0.0-beta.11 : correctif de l'accueil pour Apple TV. L'ancien accueil lisait /api/home, un seul tableau JSON de 62 Ko. Toutes les autres routes du module pour la recherche, les fiches, les episodes et la lecture renvoient un objet JSON de moins de 10 Ko, et elles marchent sur l'Apple TV. Un build de l'app Apple TV plafonne les reponses sous 62 Ko et ignore maxBytesHint : /api/home y echoue alors que le meme module marche sur iPhone. L'accueil est maintenant construit uniquement avec les pages /api/catalog (3,8 Ko chacune, objet JSON) : 4 rangs poster, 10 cartes Tendances, 10 Nouveautes, 8 Films populaires et 8 Series populaires, environ 10 Ko en tout. Deux rangs sont lus a la fois, l'adresse metaflix.app integree est utilisee tout de suite, le dernier bon accueil est conserve, et l'annuaire d'adresses n'est lu que si le catalogue echoue lui-meme. /api/home n'est plus appele. Verifications locales : accueil reel 4 rangs poster en moins de 2 s, environ 10 Ko, chaque requete catalogue sous 4 Ko, recherche, fiches, episodes et flux inchanges. La confirmation Apple TV demande encore un essai sur l'appareil.";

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
