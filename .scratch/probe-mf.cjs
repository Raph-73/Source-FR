const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
function get(url, headers = []) {
  const out = path.join(process.env.TEMP, 'mf-probe.out');
  const args = ['-sL', '-A', ua, '-o', out, '-w', '%{http_code} %{content_type} %{size_download}', url];
  for (const h of headers) { args.push('-H', h); }
  const meta = execFileSync('curl.exe', args).toString();
  return { meta, body: fs.readFileSync(out, 'utf8') };
}
for (const u of [
  'https://metaflix.fr/api/home',
  'https://metaflix.fr/api/search?q=matrix',
  'https://metaflix.fr/api/title/movie/603',
  'https://metaflix.fr/api/stream/movie/603',
  'https://metaflix.fr/api/stream/movie/603/direct',
  'https://metaflix.fr/api/stream/movie/603/moviez',
]) {
  const r = get(u, ['Accept: application/json, text/plain, */*', 'Accept-Language: fr-FR,fr;q=0.9']);
  console.log('==', u);
  console.log(r.meta);
  console.log(r.body.slice(0, 400).replace(/\s+/g, ' '));
  console.log();
}
