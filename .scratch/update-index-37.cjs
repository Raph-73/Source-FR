const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.join(__dirname, '..');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const now = Date.now();

const sportFile = 'Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-1.0.0-beta.4.zip';
const bundleFile = 'bundles/Ney-Source-Bundle-37.zip';
const sportSha = sha(path.join(root, sportFile));
const bundleSha = sha(path.join(root, bundleFile));
const sportUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + sportFile;
const bundleUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/' + bundleFile;

const changelog = '1.0.0-beta.4: The stream route answers again. The site now requires its anti-adblock session on /api/stream: without the session id (sid) that its own page registers, the route answers 403 {"error":"adblock_required"} and no URL, which is the device log (200 on the token, 403 on the stream, then "aucune source pour cette chaine"). The module now registers a sid with POST /api/pub-beacon, sends &sid= on the token and stream calls, and registers once more if a session is refused. Player pages (xstream.st) are resolved to their signed m3u8 links instead of being handed to the player as HLS; duplicate routes are dropped and at most three sources are returned. Tests actually run locally with the kit runtime over real HTTP: CANAL+ SPORT (id 2) and CANAL FOOT (id 1) returned two candyshop HLS routes whose first segments sampled as mpeg-ts, and their northlive route answered 403 from this network. TF1 (id 20) returned only its northlive route, which answered 403 from this network. Device playback was not tested and remains unverified.';
const CL_PREFIX = '1.0.0-beta.4:';
function withChangelog(list) {
  const out = (list || []).slice();
  if (out[0] && String(out[0]).startsWith(CL_PREFIX)) out[0] = changelog;
  else out.unshift(changelog);
  return out;
}

const repoPath = path.join(root, 'repository.json');
const repo = JSON.parse(fs.readFileSync(repoPath, 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = 37;
repo.bundle.packageUrl = bundleUrl;
repo.bundle.packagePath = '/Raph-73/Source-FR/main/' + bundleFile;
repo.bundle.sha256 = bundleSha;

const sport = repo.modules.find((m) => m.moduleId === 'sportingstream-v1');
if (!sport) throw new Error('SportingStream module missing from repository.json');
const oldSport = { version: sport.version, sha256: sport.sha256 };
sport.version = '1.0.0-beta.4';
sport.packageUrl = sportUrl;
sport.packagePath = '/Raph-73/Source-FR/main/' + sportFile;
sport.sha256 = sportSha;
sport.publishedAtMs = now;
sport.changelog = withChangelog(sport.changelog);
fs.writeFileSync(repoPath, JSON.stringify(repo, null, 2) + '\n');

const catPath = path.join(root, 'catalogue.json');
const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
cat.bundleVersion = 37;
cat.bundleFile = bundleFile;
const catSport = cat.modules.find((m) => /SportingStream-/.test(m.file || ''));
if (!catSport) throw new Error('SportingStream module missing from catalogue.json');
catSport.file = sportFile;
catSport.changelog = withChangelog(catSport.changelog);
cat.retiredPackages = cat.retiredPackages || [];
if (oldSport.version !== sport.version && !cat.retiredPackages.some((r) => r.file === 'Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-' + oldSport.version + '.zip')) {
  cat.retiredPackages.push({
    file: 'Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-' + oldSport.version + '.zip',
    moduleId: 'sportingstream-v1',
    version: oldSport.version,
    sha256: oldSport.sha256,
    retiredAtMs: now
  });
}
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');

console.log('publishedAtMs', now);
console.log('sport sha256', sportSha);
console.log('bundle sha256', bundleSha);
