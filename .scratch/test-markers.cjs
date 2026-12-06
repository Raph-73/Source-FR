const path = require('path');
const { loadModule, call } = require('../Synthetiq-Module-Making-Kit/tools/local_runtime.cjs');
const mod = path.resolve(__dirname, '../Synthetiq-Module-Making-Kit/StreamFlix/index.js');

const cases = [
  ['tv-79744-s1e1', 'The Rookie S1E1 (intro + outro)'],
  ['tv-79744-s1e2', 'The Rookie S1E2'],
  ['tv-100757-s1e1', 'Outer Banks S1E1 (outro only)'],
  ['tv-90228-s1e2', 'Dune Prophecy S1E2 (intro only)'],
  ['tv-126280-s1e1', 'Sex/Life S1E1 (no markers)'],
  ['movie-1368337', 'The Odyssey (movie, no markers)']
];

(async () => {
  const ctx = loadModule(mod, { verbose: false });
  for (const [href, label] of cases) {
    const t = Date.now();
    try {
      const s = await call(ctx, 'extractStreamUrl', [href]);
      console.log(label.padEnd(36), (Date.now() - t) + 'ms',
        s.error ? ('ERR ' + s.error.message) : (s.quality || ''),
        'intro=' + JSON.stringify(s.intro || null),
        'outro=' + JSON.stringify(s.outro || null),
        'url=' + (s.url ? s.url.slice(0, 70) : ''));
    } catch (e) {
      console.log(label.padEnd(36), 'THREW', e.message);
    }
  }
})();
