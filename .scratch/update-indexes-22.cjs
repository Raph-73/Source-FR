const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const { bundleSha, hashes } = JSON.parse(fs.readFileSync(path.join(__dirname, 'bundle-22.json'), 'utf8'));
const miawSha = hashes['Miaw-1.0.0-beta.3.zip'];
const now = Date.now();

const ZIP = 'Miaw-1.0.0-beta.3.zip';
const REL = 'Synthetiq-Module-Making-Kit/Miaw/dist/' + ZIP;
const CHANGELOG = "1.0.0-beta.3: Les episodes qui ne se lancaient pas (par exemple Better Call Saul) jouent maintenant. Le lecteur miaw (MP4 HD) est le flux par defaut sur presque tous les titres : son budget de resolution passe a 6 s (la redirection de son proxy prenait parfois 2-3 s et le lecteur etait abandonne) et une reponse du CDN qui ignore la plage d'octets et renvoie le fichier entier n'est plus traitee comme un echec. Les lecteurs portent les noms du site (lecteur miaw, lecteur miaw 2, lecteur vidzy, lecteur moviez) avec leur meilleure qualite. L'ordre de repli est corrige : quand le lecteur miaw ne repond pas, le lecteur miaw 2 prend le relais au lieu de Vidzy, dont le CDN bloque les agents de lecture (ExoPlayer, okhttp, VLC) et qui repondait donc 403 dans l'application. Une demande VOSTFR ne promeut plus Vidzy par defaut, et la variante VOSTFR du lecteur miaw 2 (servie sans le mot « vostfr » dans l'URL) est de nouveau reconnue comme sous-titree. Verifie en local : 24/24 lancements par defaut sur 12 titres passent par le lecteur miaw, 6 flux ouverts par defaut verifies en octets (206) avec et sans Referer, Better Call Saul et Inception passent les controles maison ; lecture reelle dans l'application non verifiee.";

const repo = JSON.parse(fs.readFileSync(path.join(root, 'repository.json'), 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = 22;
repo.bundle.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-22.zip';
repo.bundle.packagePath = '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-22.zip';
repo.bundle.sha256 = bundleSha;
const rm = repo.modules.find((m) => m.moduleId === 'miaw-v1');
rm.version = '1.0.0-beta.3';
rm.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + REL;
rm.packagePath = '/Raph-73/Source-FR/main/' + REL;
rm.sha256 = miawSha;
rm.publishedAtMs = now;
rm.changelog.unshift(CHANGELOG);
fs.writeFileSync(path.join(root, 'repository.json'), JSON.stringify(repo, null, 2) + '\n');

const cat = JSON.parse(fs.readFileSync(path.join(root, 'catalogue.json'), 'utf8'));
cat.bundleVersion = 22;
cat.bundleFile = 'bundles/Ney-Source-Bundle-22.zip';
const cm = cat.modules.find((m) => /Miaw/.test(m.file));
cm.file = REL;
cm.changelog.unshift(CHANGELOG);
fs.writeFileSync(path.join(root, 'catalogue.json'), JSON.stringify(cat, null, 2) + '\n');

console.log('miaw zip', miawSha);
console.log('bundle', bundleSha);
console.log('updated repository.json and catalogue.json');
