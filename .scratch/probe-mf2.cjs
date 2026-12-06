const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
function get(url, headers = []) {
  const out = path.join(process.env.TEMP, 'mf-probe.out');
  const args = ['-sL', '-A', ua, '-o', out, '-w', '%{http_code} %{content_type} %{size_download}', url];
  for (const h of headers) args.push('-H', h);
  const meta = execFileSync('curl.exe', args).toString();
  return { meta, body: fs.readFileSync(out, 'utf8') };
}
const variants = [
  ['no headers', []],
  ['referer site', ['Referer: https://metaflix.fr/']],
  ['referer watch', ['Referer: https://metaflix.fr/watch/movie/603']],
  ['origin', ['Origin: https://metaflix.fr']],
  ['referer+origin', ['Referer: https://metaflix.fr/', 'Origin: https://metaflix.fr']],
  ['sec-fetch', ['Referer: https://metaflix.fr/watch/movie/603', 'Origin: https://metaflix.fr', 'Sec-Fetch-Site: same-origin', 'Sec-Fetch-Mode: cors', 'Sec-Fetch-Dest: empty']],
];
for (const [name, h] of variants) {
  const r = get('https://metaflix.fr/api/stream/movie/603', ['Accept: application/json, text/plain, */*', ...h]);
  console.log('==', name, r.meta, '|', r.body.slice(0, 240).replace(/\s+/g, ' '));
}
