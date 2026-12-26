// Release MetaFlix 1.0.0-beta.12: package, rebuild the bundle, update both indexes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const version = '1.0.0-beta.12';
const bundleVersion = 58;
const moduleDir = path.join(root, 'Synthetiq-Module-Making-Kit/Metaflix');
const zipName = 'MetaFlix-' + version + '.zip';
const zipPath = path.join(moduleDir, 'dist', zipName);
const oldVersion = '1.0.0-beta.11';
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
manifest.description = manifest.description.replace(
  "Un second flux HLS (/api/v/), avec pistes audio fr et en et sous-titres VTT du site, sert d'alternative et devient le defaut quand le MP4 est signale lourd, en qualite reduite ou en audio mixte.",
  "Un second flux HLS (/api/v/), avec pistes audio fr et en et sous-titres VTT du site, sert d'alternative et devient le defaut quand le MP4 est signale lourd, en qualite reduite ou en audio mixte ; il est lu avec l'empreinte AppleCoreMedia et sans Referer, seule acceptee par le CDN des segments. Le lecteur MP4 suit le saut proxy falzey.lol avec le Referer du site pour obtenir le lien signe, meme quand ce saut renvoie d'abord vers une page Telegram."
);
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const out = execFileSync('node', [
  path.join(root, 'Synthetiq-Module-Making-Kit/templates/package.cjs'),
  '--dir', moduleDir, '--version', version, '--identity', 'SP-VID-9007-METAFLIX', '--number', '9007'
], { encoding: 'utf8' });
console.log(out.trim());
const moduleSha = sha(zipPath);

const tmp = fs.mkdtempSync('/tmp/bundle-mf12-');
const previousBundle = path.join(root, 'bundles', 'Ney-Source-Bundle-57.zip');
execFileSync('unzip', ['-q', previousBundle, '-d', tmp]);
fs.rmSync(path.join(tmp, oldZipName), { force: true });
fs.copyFileSync(zipPath, path.join(tmp, zipName));
fs.rmSync(bundlePath, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundlePath, '.'], { cwd: tmp });
console.log('bundle entries:', fs.readdirSync(tmp).sort().join(' '));
fs.rmSync(tmp, { recursive: true, force: true });
const bundleSha = sha(bundlePath);

const changelog = "1.0.0-beta.12: Playback fix for HLS titles over AirPlay (for example Spider-Man: Brand New Day, which loaded forever on the TV while the MP4-based Harry Potter played). Two causes found on the live sources. First, the HLS segment CDN (free.finepulfe.xyz) answers 403 to Chrome, VLC and Safari and to any Referer or Origin; it answers 200 only to an AppleCoreMedia user agent. The HLS reader and the headers given to the player used a Chrome fingerprint, so segments failed. HLS headers now use AppleCoreMedia and carry no Referer. Second, the MP4 reader missed titles served by the site's proxy hop (falzey.lol): without the site Referer that hop redirects to a Telegram page, with it returns the signed MP4. A redirect to a non-media page is now retried once with the site Referer, so those titles get their signed MP4 again as a second quality (Spider-Man: Brand New Day now offers MetaFlix HLS 1080p and MetaFlix MP4 HD; Breaking Bad also gets its MP4 back). The site's own default rule is unchanged. Local checks: HLS playlist and first segment answer 200 with the returned headers, the signed MP4 answers a one-byte range, search, home, details and episodes unchanged. AirPlay on the Apple TV still requires a device test.";
const changelogFr = "1.0.0-beta.12 : correctif de lecture pour les titres HLS en AirPlay (par exemple Spider-Man : Brand New Day, qui chargeait a l'infini sur la tele alors que Harry Potter, en MP4, passait). Deux causes trouvees sur les sources reelles. D'abord, le CDN des segments HLS (free.finepulfe.xyz) repond 403 a Chrome, VLC et Safari et a tout Referer ou Origin ; il ne repond 200 qu'a un agent AppleCoreMedia. Le lecteur HLS et les en-tetes donnes au lecteur utilisaient une empreinte Chrome : les segments echouaient. Les en-tetes HLS utilisent maintenant AppleCoreMedia sans Referer. Ensuite, le lecteur MP4 ratait les titres servis par le saut proxy du site (falzey.lol) : sans le Referer du site, ce saut renvoie vers une page Telegram ; avec, il renvoie le MP4 signe. Un renvoi vers une page non media est maintenant retente une fois avec le Referer du site : ces titres retrouvent leur MP4 signe comme seconde qualite (Spider-Man : Brand New Day propose maintenant MetaFlix HLS 1080p et MetaFlix MP4 HD ; Breaking Bad retrouve aussi son MP4). La regle par defaut du site ne change pas. Verifications locales : la playlist HLS et le premier segment repondent 200 avec les en-tetes renvoyes, le MP4 signe repond a une requete d'un octet, recherche, accueil, fiches et episodes inchanges. L'AirPlay sur l'Apple TV demande encore un essai sur l'appareil.";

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
