const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
function req(url, headers = [], range) {
  const out = path.join(process.env.TEMP, 'mf-probe3.out');
  const args = ['-sL', '-A', ua, '-o', out, '-w', '%{http_code} %{content_type} %{size_download} %{url_effective}', url];
  if (range) args.push('-r', range);
  for (const h of headers) args.push('-H', h);
  const meta = execFileSync('curl.exe', args).toString();
  const body = fs.readFileSync(out);
  return { meta, body };
}
for (const u of [
  'https://metaflix.fr/api/stream/movie/603/direct',
  'https://metaflix.fr/api/stream/movie/603/moviez',
]) {
  const r = req(u, ['Accept: application/json, text/plain, */*', 'Referer: https://metaflix.fr/']);
  console.log('==', u, r.meta, '|', r.body.toString('utf8').slice(0, 300).replace(/\s+/g, ' '));
}
const mp4 = 'https://pro1.goliath.website/series/VF/Matrix/S01/matrix-S01-E01.mp4';
for (const h of [
  ['site referer', ['Referer: https://metaflix.fr/', 'Accept-Encoding: identity']],
  ['no referer', ['Accept-Encoding: identity']],
]) {
  const r = req(mp4, h, '0-1');
  console.log('== mp4', h[0], r.meta, '|', r.body.length, r.body.toString('hex'));
}
