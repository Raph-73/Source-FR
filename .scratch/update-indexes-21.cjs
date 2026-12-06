const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const { bundleSha, hashes } = JSON.parse(fs.readFileSync(path.join(__dirname, 'bundle-21.json'), 'utf8'));
const miawSha = hashes['Miaw-1.0.0-beta.2.zip'];
const now = Date.now();

const ZIP = 'Miaw-1.0.0-beta.2.zip';
const REL = 'Synthetiq-Module-Making-Kit/Miaw/dist/' + ZIP;
const CHANGELOG = "1.0.0-beta.2: Les series affichent de nouveau tous leurs episodes et la lecture ne reste plus sur « request video link ». Deux causes corrigees : (1) le site limite les requetes (HTTP 429) et le module transformait cette reponse en liste vide ou tronquee ; les requetes au site sont desormais espacees (400 ms, elargies apres un 429), les fiches, listes d'episodes et pages catalogue sont mises en cache, et un 429 affiche un message explicite au lieu de cacher des episodes. (2) Le CDN Vidzy renvoyait une playlist leurre auto-referente au fingerprint Chrome, et le HLS du lecteur miaw2 etait renvoye vers une playlist promo quand un Referer miaw.tv l'accompagnait ; toutes les requetes Vidzy utilisent maintenant le fingerprint Firefox, le Referer est retire des en-tetes par defaut du manifeste, et le MP4 blink (qui joue sous n'importe quel client) est ouvert par defaut. Verifie en local : Les Simpson 808 episodes sur 38 saisons, Les Griffin 456, Esprits criminels 364, Bob l'eponge 339, Bleach 392, 12 fiches completes, et les routes MP4/HLS echantillonnees (signature iso-media / mpeg-ts) ; lecture reelle dans l'application non verifiee.";

const repo = JSON.parse(fs.readFileSync(path.join(root, 'repository.json'), 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = 21;
repo.bundle.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-21.zip';
repo.bundle.packagePath = '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-21.zip';
repo.bundle.sha256 = bundleSha;
const rm = repo.modules.find((m) => m.moduleId === 'miaw-v1');
rm.version = '1.0.0-beta.2';
rm.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + REL;
rm.packagePath = '/Raph-73/Source-FR/main/' + REL;
rm.sha256 = miawSha;
rm.publishedAtMs = now;
rm.changelog.unshift(CHANGELOG);
fs.writeFileSync(path.join(root, 'repository.json'), JSON.stringify(repo, null, 2) + '\n');

const cat = JSON.parse(fs.readFileSync(path.join(root, 'catalogue.json'), 'utf8'));
cat.bundleVersion = 21;
cat.bundleFile = 'bundles/Ney-Source-Bundle-21.zip';
const cm = cat.modules.find((m) => /Miaw/.test(m.file));
cm.file = REL;
cm.changelog.unshift(CHANGELOG);
fs.writeFileSync(path.join(root, 'catalogue.json'), JSON.stringify(cat, null, 2) + '\n');

console.log('miaw zip', miawSha);
console.log('bundle', bundleSha);
console.log('updated repository.json and catalogue.json');
