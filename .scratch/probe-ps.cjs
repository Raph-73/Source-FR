const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const urls = [
  'https://poseidon-scans.net/api/search?q=&page=1',
  'https://poseidon-scans.net/api/search?q=&page=2',
  'https://poseidon-scans.net/api/search?q=a&page=1',
  'https://poseidon-scans.net/api/search?q=a&page=2',
  'https://poseidon-scans.net/api/search?q=one&page=1',
  'https://poseidon-scans.net/api/search?q=one&page=2',
];
for (const u of urls) {
  const out = path.join(process.env.TEMP, 'ps-probe.json');
  execFileSync('curl.exe', ['-sL', '-A', ua, u, '-o', out]);
  const j = JSON.parse(fs.readFileSync(out, 'utf8'));
  console.log('==', u);
  console.log('keys', Object.keys(j), 'total', j.total, 'pages', j.pages, 'n', (j.mangas||[]).length);
  console.log((j.mangas || []).slice(0, 3).map(m => m.title + ' | ' + m.slug).join(' ;; '));
}
