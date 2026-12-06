const fs = require('node:fs');
const https = require('node:https');
const url = process.argv[2];
const out = process.argv[3];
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
      fs.writeFileSync(out, buf);
      const crypto = require('node:crypto');
      console.log('bytes', buf.length, 'sha256', crypto.createHash('sha256').update(buf).digest('hex'));
    });
  }).on('error', e => console.error(e.message));
}
get(url);
