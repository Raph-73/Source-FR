const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
for (const u of [
  'https://poseidon-scans.net/api/search?q=&page=1&sort=popular',
  'https://poseidon-scans.net/api/search?q=&page=1&sort=views',
  'https://poseidon-scans.net/api/search?q=&page=1&orderBy=viewCount',
  'https://poseidon-scans.net/api/mangas/popular',
  'https://poseidon-scans.net/api/popular',
  'https://poseidon-scans.net/populaires',
]) {
  const out = path.join(process.env.TEMP, 'ps-probe3.out');
  try {
    execFileSync('curl.exe', ['-sL', '-A', ua, '-o', out, '-w', '%{http_code} %{content_type}', u]);
    const raw = fs.readFileSync(out, 'utf8');
    console.log('==', u, raw.slice(0, 160).replace(/\s+/g, ' '));
  } catch (e) { console.log('fail', u, e.message); }
}
