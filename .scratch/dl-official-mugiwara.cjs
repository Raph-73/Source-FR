const fs = require('node:fs');
const https = require('node:https');
const url = 'https://github.com/kas021/Synthetiq-Modules/releases/download/module-mugiwara-v1-v1.1.0-beta.5/Mugiwara-1.1.0-beta.5.zip';
function get(u, depth = 0) {
  https.get(u, { headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && depth < 6) {
      res.resume();
      return get(new URL(res.headers.location, u).toString(), depth + 1);
    }
    if (res.statusCode !== 200) { console.error('HTTP', res.statusCode); res.resume(); return; }
    const chunks = [];
    res.on('data', c => chunks.push(c));
    res.on('end', () => {
      const buf = Buffer.concat(chunks);
      fs.writeFileSync(__dirname + '/official-mugiwara.zip', buf);
      const crypto = require('node:crypto');
      console.log('bytes', buf.length, 'sha256', crypto.createHash('sha256').update(buf).digest('hex'));
    });
  }).on('error', e => console.error(e.message));
}
get(url);
