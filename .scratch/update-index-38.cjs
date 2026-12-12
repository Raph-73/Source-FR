const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const now = Date.now();

const moduleFile = 'Synthetiq-Module-Making-Kit/SushiScan/dist/SushiScan-1.0.0-beta.1.zip';
const bundleFile = 'bundles/Ney-Source-Bundle-38.zip';
const moduleSha = sha(path.join(root, moduleFile));
const bundleSha = sha(path.join(root, bundleFile));
const moduleUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + moduleFile;
const bundleUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + bundleFile;

const changelog = '1.0.0-beta.1: New Sushi Scan module (sushiscan.net): French manga, manhwa and manhua catalogue with search, details, complete chapter lists (chapters and compiled volumes) and page-by-page reading from the reader JSON payload or its lazy images. Discovery returns the latest releases and pages through the catalogue. The site can answer a Cloudflare browser challenge to non-browser clients; the module detects that page and returns an empty list instead of bypassing it. Fixture checks pass on the Nvel-fr HTML fixtures (search, unsafe and foreign-host filtering, details, six chapters, three image URLs, payload fallback, lazy reader, malformed page, challenge page). Live checks from this network are blocked by the Cloudflare challenge, so device reading remains unverified.';

const presentation = {
  category: 'Manga',
  purpose: 'Manga, manhwa & scans',
  recommended: false,
  language: 'French',
  iconUrl: 'https://sushiscan.net/wp-content/uploads/sushiscanlogo.webp'
};

const repoPath = path.join(root, 'repository.json');
const repo = JSON.parse(fs.readFileSync(repoPath, 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = 38;
repo.bundle.packageUrl = bundleUrl;
repo.bundle.packagePath = '/Raph-73/Source-FR/main/' + bundleFile;
repo.bundle.sha256 = bundleSha;

let sushi = repo.modules.find((m) => m.moduleId === 'sushiscan-v1');
if (!sushi) {
  sushi = {
    moduleId: 'sushiscan-v1',
    moduleFamilyId: 'sushiscan_v1',
    moduleIdentity: 'SP-IMG-9011-SUSHISCAN',
    moduleIdentityNumber: 9011,
    contentType: 'image',
    version: '1.0.0-beta.1',
    minAppVersion: '8.0.0',
    packageUrl: moduleUrl,
    packagePath: '/Raph-73/Source-FR/main/' + moduleFile,
    sha256: moduleSha,
    publishedAtMs: now,
    changelog: [changelog],
    presentation,
    signature: ''
  };
  const poseidon = repo.modules.findIndex((m) => m.moduleId === 'poseidon-scans-v1');
  if (poseidon >= 0) repo.modules.splice(poseidon + 1, 0, sushi);
  else repo.modules.push(sushi);
} else {
  sushi.version = '1.0.0-beta.1';
  sushi.packageUrl = moduleUrl;
  sushi.packagePath = '/Raph-73/Source-FR/main/' + moduleFile;
  sushi.sha256 = moduleSha;
  sushi.publishedAtMs = now;
  if ((sushi.changelog || [])[0] !== changelog) sushi.changelog = [changelog, ...(sushi.changelog || [])];
}
fs.writeFileSync(repoPath, JSON.stringify(repo, null, 2) + '\n');

const catPath = path.join(root, 'catalogue.json');
const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
cat.bundleVersion = 38;
cat.bundleFile = bundleFile;
let catSushi = cat.modules.find((m) => /SushiScan-/.test(m.file || ''));
if (!catSushi) {
  catSushi = { file: moduleFile, presentation, changelog: [changelog] };
  const catPoseidon = cat.modules.findIndex((m) => /PoseidonScan-/.test(m.file || ''));
  if (catPoseidon >= 0) cat.modules.splice(catPoseidon + 1, 0, catSushi);
  else cat.modules.push(catSushi);
} else {
  catSushi.file = moduleFile;
  if ((catSushi.changelog || [])[0] !== changelog) catSushi.changelog = [changelog, ...(catSushi.changelog || [])];
}
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');

console.log('publishedAtMs', now);
console.log('module sha256', moduleSha);
console.log('bundle sha256', bundleSha);
