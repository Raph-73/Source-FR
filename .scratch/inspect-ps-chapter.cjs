const fs = require('fs');
const path = require('path');
const h = fs.readFileSync(path.join(process.env.TEMP, 'ps-chapter.html'), 'utf8');

// JSON-LD blocks
const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
let m;
while ((m = re.exec(h))) {
  try {
    const j = JSON.parse(m[1]);
    if (j['@type'] === 'ComicIssue') {
      console.log('ComicIssue pages', j.numberOfPages, 'hasPart', (j.hasPart || []).length);
      console.log(JSON.stringify(j.hasPart));
    }
  } catch (e) { console.log('ld parse fail', e.message); }
}

// data-order / src pairs
const imgRe = /data-order="(\d+)"[^>]*>\s*<img[^>]*src="([^"]+)"/g;
const pages = [];
while ((m = imgRe.exec(h))) pages.push([Number(m[1]), m[2]]);
pages.sort((a, b) => a[0] - b[0]);
console.log('img pairs', pages.length, pages.slice(0, 3), pages.slice(-2));

// Look for embedded pages array
for (const key of ['\\"pages\\":', '"pages":', '\\"images\\":', 'pageUrls', 'chapterPages']) {
  const i = h.indexOf(key);
  console.log('key', key, i);
  if (i >= 0) console.log(h.slice(Math.max(0, i - 300), i + 900));
}
