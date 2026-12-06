const fs = require('fs');
const p = 'repository.json';
const j = JSON.parse(fs.readFileSync(p, 'utf8'));
const at = Date.now();
j.publishedAtMs = at;
j.bundle = {
  version: 29,
  minAppVersion: '8.0.0',
  packageUrl: 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-29.zip',
  packagePath: '/Raph-73/Source-FR/main/bundles/Ney-Source-Bundle-29.zip',
  sha256: '239db477b253cd10490a8d24c6a96ba00b9e13284fd89723b6cb30acf882ebc5',
  signature: ''
};
const mug = j.modules.find(m => m.moduleId === 'mugiwara-v1');
mug.version = '1.0.0-beta.9';
mug.packageUrl = 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.9.zip';
mug.packagePath = '/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/Mugiwara/dist/Mugiwara-1.0.0-beta.9.zip';
mug.sha256 = '326968aad879776f4d7c3887af94b6540b2cfc3cc8576704a9cdaa5a0b384803';
mug.publishedAtMs = at;
mug.changelog.unshift(
  '1.0.0-beta.9: Opening an anime fiche no longer hands the app a 1920x2880 poster. The details image/poster now uses the 600-wide season poster (71-119 KB, 0.54 Mpx) instead of the 1920 one (169-529 KB, 5.5 Mpx, about 25 MB decoded), which the app decoded during the page-opening animation and which showed up as stutter; the home hero still uses the 1920 artwork because it is painted full-screen. The module own work was measured clean on the same fiches (250-532 ms, 1 KB payload, event-loop gaps at most 21 ms), so the artwork was the only heavy item it handed over. Descriptions, episode counts, markers and playback are unchanged.'
);
j.modules.push({
  moduleId: 'sportingstream-v1',
  moduleFamilyId: 'sportingstream_v1',
  moduleIdentity: 'SP-VID-9008-SPORTINGSTREAM',
  moduleIdentityNumber: 9008,
  contentType: 'video',
  version: '1.0.0-beta.1',
  minAppVersion: '8.0.0',
  packageUrl: 'https://raw.githubusercontent.com/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-1.0.0-beta.1.zip',
  packagePath: '/Raph-73/Source-FR/main/Synthetiq-Module-Making-Kit/SportingStream/dist/SportingStream-1.0.0-beta.1.zip',
  sha256: '955000d605ec01645c1a98a1b9cc6c4551e55b341f35a96d12a119d59883f06c',
  publishedAtMs: at,
  changelog: [
    '1.0.0-beta.1: New SportingStream module (sportingstream.site), a live sport source. Search by channel, competition or match; channel and programme fiches; the site seven-day EPG with a day guide per channel; and discovery rows (live now, next 24 hours, one row per channel category, all channels). Playback asks the site for its short-lived token, then reads the one to three proxied HLS playlists it publishes and answers isLive=true, so the app keeps live-safe playback (no resume, no download, no seek, no markers). No stats provider is involved, so no liveEvent is exposed. Local checks: search, details, episodes, stream and discovery passed on CANAL FOOT and CANAL + SPORT, and one sampled segment of each of the three routes answered as mpeg-ts. Channels with a single source and channels with three both resolve; nothing is cached, so an expired token is refreshed by the next call. Device playback, the app Live tab routing and the source lifetime over a full day remain unverified.'
  ],
  presentation: {
    category: 'Live sport',
    purpose: 'Live French sport channels',
    recommended: false,
    language: 'French',
    iconUrl: 'https://sportingstream.site/logo.png'
  },
  signature: ''
});
fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
console.log('repository updated at', at);
