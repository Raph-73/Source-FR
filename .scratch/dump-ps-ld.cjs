const fs = require('fs');
const path = require('path');
const h = fs.readFileSync(path.join(process.env.TEMP, 'ps-serie.html'), 'utf8');
const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
let m;
while ((m = re.exec(h))) {
  try {
    const j = JSON.parse(m[1]);
    if (j['@type'] === 'ComicSeries') {
      console.log(JSON.stringify(j, null, 1).slice(0, 4000));
    }
  } catch (e) { console.log('fail', e.message); }
}
console.log('--- description occurrences');
let idx = -1, n = 0;
while ((idx = h.indexOf('description', idx + 1)) >= 0 && n < 12) {
  n++;
  console.log(n, JSON.stringify(h.slice(idx - 80, idx + 500)));
}
