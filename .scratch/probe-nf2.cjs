const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
for (const u of [
  'https://novelfrance.fr/api/chapters/solo-leveling?skip=0&take=100&order=asc',
  'https://novelfrance.fr/api/chapters/solo-leveling?skip=100&take=100&order=asc',
  'https://novelfrance.fr/api/chapters/solo-leveling?skip=0&take=500&order=asc',
]) {
  const out = path.join(process.env.TEMP, 'nf-probe2.json');
  execFileSync('curl.exe', ['-sL', '-A', ua, u, '-o', out]);
  const j = JSON.parse(fs.readFileSync(out, 'utf8'));
  console.log('==', u);
  console.log('keys', Object.keys(j), 'total', j.total, 'hasMore', j.hasMore, 'skip', j.skip, 'take', j.take, 'n', (j.chapters||[]).length);
  console.log('first', JSON.stringify((j.chapters||[])[0]));
  console.log('last', JSON.stringify((j.chapters||[]).slice(-1)[0]));
}
