#!/usr/bin/env node
// Scratch stream matrix for the Metaflix module (not part of the kit release).
const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const ctx = loadModule(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js'), { verbose: false });

const CASES = [
  ['Mentalist S1E1 (expect zen MP4 1080p default)', 'tv-5920-s1e1'],
  ['Flash S1E1 (expect HLS 720p default)', 'tv-60735-s1e1'],
  ['One Piece S1E1 (markers, zen MP4 default)', 'tv-37854-s1e1'],
  ['Spider-Man Brand New Day (heavy movie, HLS 1080p)', 'movie-969681'],
  ['Waves (movie MP4)', 'movie-533444'],
  ['Upcoming episode s1e9', 'tv-279246-s1e9']
];

async function main() {
  for (const [label, href] of CASES) {
    const t0 = Date.now();
    try {
      const s = await call(ctx, 'extractStreamUrl', [href, 'dub'], 28000);
      const q = (s.qualities || []).map(x => x.label);
      console.log('\n==', label, Date.now() - t0, 'ms');
      console.log('default:', s.quality, '| streamType:', s.streamType, '| provider:', s.provider);
      console.log('url:', String(s.url || '').slice(0, 110));
      console.log('qualities:', JSON.stringify(q).slice(0, 400));
      console.log('subtitles:', (s.subtitles || []).length, 'intro:', JSON.stringify(s.intro || null), 'outro:', JSON.stringify(s.outro || null));
      console.log('servers:', (s.servers || []).map(r => r.name + '/' + r.streamType + '/' + r.lang).join(' , '));
      if (s.error) console.log('error:', s.error.message);
    } catch (e) {
      console.log('\n==', label, Date.now() - t0, 'ms FAIL:', String(e && e.message || e).slice(0, 220));
    }
  }
}
main().catch(e => { console.error('MATRIX FAIL', e); process.exitCode = 1; });
