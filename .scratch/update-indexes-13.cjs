const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const now = Date.now();
const sha = (rel) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex');
const bundleSha = sha('bundles/Ney-Source-Bundle-13.zip');
const pkgSha = sha('Synthetiq-Module-Making-Kit/StreamFlix/dist/StreamFlix-1.0.0-beta.2.zip');
const oldSha = sha('Synthetiq-Module-Making-Kit/StreamFlix/dist/StreamFlix-1.0.0-beta.1.zip');

const presentation = {
  category: 'Films & Series',
  purpose: 'Catalogue francophone (VF)',
  recommended: false,
  language: 'Francais (VF)',
  languages: ['dub'],
  iconUrl: 'https://stream-flix.lol/logo.png'
};

const changelog = [
  "1.0.0-beta.2: Episodes now carry the intro and outro skip markers the site's own player shows. The series' IMDb id is resolved through the site's TMDB proxy, the public IntroDB endpoint the site proxies is queried for the episode, and the segments are converted to seconds and validated (end after start) before being attached as intro/outro, the skip metadata of contract v4. The lookups run in parallel with the video resolution and are cached in memory (IMDb id 7 days, segments 30 min), so start-up time is unchanged. When IntroDB has no data for an episode the fields are simply absent and playback is untouched; movies never carry them. Recap and post-credits markers stay out because the contract has no field for them.",
  "1.0.0-beta.1: New StreamFlix module (stream-flix.lol): French VF catalogue of 8,000+ movies and 850+ series with search, details, seasons/episodes and discovery (a la une, latest additions, best rated). Search hits the site index first and, when an unaccented query returns nothing (\"odyssee\" vs \"L'Odyssee\"), falls back to TMDB multi-search filtered through the catalogue lookup so only playable titles appear. Playback goes through the public video-url API: the CDN answers two 302 hops (proxy, then a signed ?ff= MP4 link), and the module resolves both with Range probes and hands the player and the downloader the signed file with the exact headers, instead of a routing URL that loses headers on redirect. Files are progressive MP4 (streamType mp4, downloadable); measured renditions include The Odyssey 1920x1080, Outer Banks S1 1920x960, The Rookie S1 1080p and S8 720p, Dune Prophecy 1920x960. The site's own quality field (HD) is what the picker reports. Titles or episodes without a file fail with an explicit message."
];

const repo = JSON.parse(fs.readFileSync(path.join(root, 'repository.json'), 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = 13;
repo.bundle.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-13.zip';
repo.bundle.packagePath = '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-13.zip';
repo.bundle.sha256 = bundleSha;

const moduleEntry = {
  moduleId: 'streamflix-v1',
  moduleFamilyId: 'streamflix_v1',
  moduleIdentity: 'SP-VID-9004-STREAMFLIX',
  moduleIdentityNumber: 9004,
  contentType: 'video',
  version: '1.0.0-beta.2',
  minAppVersion: '8.0.0',
  packageUrl: 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/StreamFlix/dist/StreamFlix-1.0.0-beta.2.zip',
  packagePath: '/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/StreamFlix/dist/StreamFlix-1.0.0-beta.2.zip',
  sha256: pkgSha,
  publishedAtMs: now,
  changelog,
  presentation,
  signature: ''
};
const found = repo.modules.findIndex((m) => m.moduleId === 'streamflix-v1');
if (found >= 0) repo.modules[found] = moduleEntry;
else repo.modules.push(moduleEntry);
fs.writeFileSync(path.join(root, 'repository.json'), JSON.stringify(repo, null, 2) + '\n');

const cat = JSON.parse(fs.readFileSync(path.join(root, 'catalogue.json'), 'utf8'));
cat.bundleVersion = 13;
cat.bundleFile = 'bundles/Ney-Source-Bundle-13.zip';
const catEntry = {
  file: 'Synthetiq-Module-Making-Kit/StreamFlix/dist/StreamFlix-1.0.0-beta.2.zip',
  presentation,
  changelog
};
const catFound = cat.modules.findIndex((m) => m.file.includes('/StreamFlix/'));
if (catFound >= 0) cat.modules[catFound] = catEntry;
else cat.modules.push(catEntry);

cat.retiredPackages = cat.retiredPackages || [];
const twin = cat.retiredPackages.find((p) => p.file.indexOf('StreamFlix-1.0.0-beta.1.zip') >= 0);
if (!twin) {
  cat.retiredPackages.push({
    file: 'Synthetiq-Module-Making-Kit/StreamFlix/dist/StreamFlix-1.0.0-beta.1.zip',
    moduleId: 'streamflix-v1',
    version: '1.0.0-beta.1',
    sha256: oldSha,
    retiredAtMs: now
  });
}
fs.writeFileSync(path.join(root, 'catalogue.json'), JSON.stringify(cat, null, 2) + '\n');

console.log('bundle13', bundleSha);
console.log('streamflix beta.2', pkgSha);
console.log('streamflix beta.1 (retired)', oldSha);
console.log('publishedAtMs', now);
