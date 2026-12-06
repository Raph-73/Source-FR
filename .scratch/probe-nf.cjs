const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const urls = [
  'https://novelfrance.fr/api/search?q=a',
  'https://novelfrance.fr/api/search?q=a&skip=20&take=20',
  'https://novelfrance.fr/api/search?q=',
  'https://novelfrance.fr/api/search?q=&skip=20&take=20',
  'https://novelfrance.fr/api/chapters/solo-leveling?skip=0&take=100&order=asc',
];
for (const u of urls) {
  const out = path.join(process.env.TEMP, 'nf-probe.json');
  execFileSync('curl.exe', ['-sL', '-A', ua, u, '-o', out]);
  const j = JSON.parse(fs.readFileSync(out, 'utf8'));
  console.log('==', u);
  console.log('keys', Object.keys(j));
  for (const k of Object.keys(j)) {
    const v = j[k];
    if (Array.isArray(v)) console.log(' ', k, 'array', v.length, v[0] ? JSON.stringify(v[0]).slice(0, 300) : '');
    else if (typeof v === 'object' && v) console.log(' ', k, JSON.stringify(v).slice(0, 200));
    else console.log(' ', k, v);
  }
}
