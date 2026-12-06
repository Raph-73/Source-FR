const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
function req(url, headers = [], range) {
  const out = path.join(process.env.TEMP, 'mf-hls.out');
  const args = ['-sL', '-A', ua, '-o', out, '-w', '%{http_code} %{content_type} %{size_download} %{url_effective}', url];
  if (range) args.push('-r', range);
  for (const h of headers) args.push('-H', h);
  const meta = execFileSync('curl.exe', args).toString();
  const body = fs.readFileSync(out);
  return { meta, body };
}
const j = req('https://metaflix.fr/api/stream/movie/603/direct', ['Accept: application/json, text/plain, */*', 'Referer: https://metaflix.fr/']).body.toString('utf8');
const token = JSON.parse(j).url;
console.log('token', token.slice(0, 80));
for (const h of [
  ['plain', []],
  ['site referer', ['Referer: https://metaflix.fr/']],
  ['no accept-encoding', ['Accept: */*']],
]) {
  const r = req('https://metaflix.fr' + token, h);
  console.log('==', h[0], r.meta, '|', r.body.toString('utf8').slice(0, 260).replace(/\s+/g, ' '));
}
const master = req('https://metaflix.fr' + token, []).body.toString('utf8');
const firstVariant = (master.match(/^https?:\/\/[^\s]+\.m3u8[^\s]*/m) || master.match(/^[^\s#].*\.m3u8.*/m) || [])[0];
console.log('variant line', firstVariant);
if (firstVariant) {
  const vurl = /^https?:/.test(firstVariant) ? firstVariant : new URL(firstVariant, 'https://metaflix.fr' + token).toString();
  const vr = req(vurl, []);
  console.log('variant', vr.meta, '|', vr.body.toString('utf8').slice(0, 300).replace(/\s+/g, ' '));
}
