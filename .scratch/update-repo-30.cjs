const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const readJson = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
const writeJson = (name, value) => fs.writeFileSync(path.join(root, name), JSON.stringify(value, null, 2) + '\n');
const sha = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, rel))).digest('hex');

const repo = readJson('repository.json');
const cat = readJson('catalogue.json');
const now = Date.now();

const mod = repo.modules.find(m => m.moduleId === 'sportingstream-v1');
const catMod = cat.modules.find(m => /SportingStream-1\.0\.0-beta\.1\.zip$/.test(m.file));
if (!mod || !catMod) throw new Error('SportingStream entries missing');

const oldSha = mod.sha256;
const zipRel = 'Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-1.0.0-beta.2.zip';
const bundleRel = 'bundles/Ney-Source-Bundle-30.zip';
const moduleUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + zipRel;
const bundleUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + bundleRel;

const changelog = [
  "1.0.0-beta.2: The app Live tab can now load the module. The Live tab asks modules with config.capabilities.live_discovery_v1 for liveHome(); the module now exports it and returns one entry per channel (id sportingstream:<id>, title, category, kind=channel, logo imageUrl, language, status) for all 31 channels, using the same ids extractDetails/extractEpisodes/extractStreamUrl already accept. The manifest category is now Live TV (purpose Sport), the way the app groups live sources, and the stream response now also carries url and type next to streams/streamType so the live player can take the default route directly. Measured locally: liveHome 369 ms for 31 channels, search 17 ms, details 1 ms, channel stream 119 ms returning url + isLive=true. The token flow, EPG and playback logic are unchanged; device confirmation of the Live tab still has to be done."
];

mod.version = '1.0.0-beta.2';
mod.packageUrl = moduleUrl;
mod.packagePath = '/Raph-73/Source-FR/main/' + zipRel;
mod.sha256 = sha(zipRel);
mod.publishedAtMs = now;
mod.changelog = changelog.concat(mod.changelog || []).slice(0, 6);
mod.presentation.category = 'Live TV';
mod.presentation.purpose = 'Sport';

catMod.file = 'Raph-73/Source-FR/main/' + zipRel;
catMod.changelog = changelog.concat(catMod.changelog || []).slice(0, 6);
catMod.presentation.category = 'Live TV';
catMod.presentation.purpose = 'Sport';

repo.publishedAtMs = now;
repo.bundle.version = 30;
repo.bundle.packageUrl = bundleUrl;
repo.bundle.packagePath = '/Raph-73/Source-FR/main/' + bundleRel;
repo.bundle.sha256 = sha(bundleRel);

cat.bundleVersion = 30;
cat.bundleFile = bundleRel;
cat.retiredPackages = cat.retiredPackages || [];
cat.retiredPackages.push({
  file: 'Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-1.0.0-beta.1.zip',
  moduleId: 'sportingstream-v1',
  version: '1.0.0-beta.1',
  sha256: oldSha,
  retiredAtMs: now
});

writeJson('repository.json', repo);
writeJson('catalogue.json', cat);
console.log('module sha', mod.sha256);
console.log('bundle sha', repo.bundle.sha256);
console.log('publishedAtMs', now);
