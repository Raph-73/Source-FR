const fs = require('node:fs');

const repoPath = 'repository.json';
const catPath = 'catalogue.json';
const now = 1794399603626;
const bundleSha = '6915b422ad129071c55cb1ab2297ade57edc780bb016ab6d5eb8bfeed798d6d6';
const zipSha = '3dd75938c5426275ad8349b80a971967bc1f7c2cae37bf7af0fa5a4ecdc54149';
const changelog = "1.0.0-beta.6: Highest checked quality is now the default. Vidzy's own files cap at 480p (its master carries a single 864x488 rendition), while the moviez source of the same catalogue exposes 1080p and 720p for many titles, so the picker was opening the 480p file while taller renditions sat unused. Every checked rendition from every reader is now listed highest first and the tallest one opens: L'Odyssee, Masterplan and Fall 2 start at Moviez 1080p, Vidzy 480p and Moviez 720p remain selectable, and a title where only Vidzy exists (Outer Banks S01E01/E02) still plays. Each entry keeps its player name and quality. The Vidzy Firefox-UA fix from beta.5 is unchanged.";

const repo = JSON.parse(fs.readFileSync(repoPath, 'utf8'));
repo.publishedAtMs = now;
repo.bundle.version = 11;
repo.bundle.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-11.zip';
repo.bundle.packagePath = '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-11.zip';
repo.bundle.sha256 = bundleSha;
const rmod = repo.modules.find((m) => m.moduleId === 'cineregal-v1');
rmod.version = '1.0.0-beta.6';
rmod.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/Cineregal/dist/CineRegal-1.0.0-beta.6.zip';
rmod.packagePath = '/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/Cineregal/dist/CineRegal-1.0.0-beta.6.zip';
rmod.sha256 = zipSha;
rmod.publishedAtMs = now;
rmod.changelog.unshift(changelog);
fs.writeFileSync(repoPath, JSON.stringify(repo, null, 2) + '\n');

const cat = JSON.parse(fs.readFileSync(catPath, 'utf8'));
cat.bundleVersion = 11;
cat.bundleFile = 'bundles/Ney-Source-Bundle-11.zip';
const cmod = cat.modules.find((m) => m.file.includes('/Cineregal/'));
cmod.file = 'Synthetiq-Module-Making-Kit/Cineregal/dist/CineRegal-1.0.0-beta.6.zip';
cmod.changelog.unshift(changelog);
cat.retiredPackages.push({
  file: 'Synthetiq-Module-Making-Kit/Cineregal/dist/CineRegal-1.0.0-beta.5.zip',
  moduleId: 'cineregal-v1',
  version: '1.0.0-beta.5',
  sha256: 'be507eb9a34e4c6ccf2d6d28deed18d7142951b06ce967151b07197ac84de5af',
  retiredAtMs: now
});
fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');
console.log('indexes updated');
