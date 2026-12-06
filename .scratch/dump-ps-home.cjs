const fs = require('fs');
const h = fs.readFileSync(process.env.TEMP + '/ps-home2.html', 'utf8');
const un = h.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
for (const key of ['"latestUpdates"', '"popular"', '"mangas"', '"trending"', '"recent"', '"banners"', '"topMangas"', '"sections"']) {
  let i = un.indexOf(key);
  console.log(key, i);
  if (i >= 0) console.log(un.slice(i - 100, i + 700).replace(/\s+/g, ' '));
}
