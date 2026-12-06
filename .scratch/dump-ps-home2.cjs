const fs = require('fs');
const h = fs.readFileSync(process.env.TEMP + '/ps-home2.html', 'utf8');
const un = h.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
for (const key of ['viewCount', 'coverImage', 'chapterNumber', 'latestChapter', 'banner', 'ranking', 'Top', 'Populaire', 'Nouveaut']) {
  let idx = -1, n = 0;
  while ((idx = un.indexOf(key, idx + 1)) >= 0 && n < 3) {
    n++;
    console.log('===', key, idx);
    console.log(un.slice(Math.max(0, idx - 200), idx + 400).replace(/\s+/g, ' '));
  }
}
