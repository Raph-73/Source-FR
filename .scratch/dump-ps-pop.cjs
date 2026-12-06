const fs = require('fs');
const h = fs.readFileSync(process.env.TEMP + '/ps-populaires.html', 'utf8');
const un = h.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
console.log('len', h.length);
for (const key of ['"mangas":', '"initialData"', '"items":', '"popular', '"viewCount"', 'storage/covers']) {
  let i = un.indexOf(key);
  console.log('===', key, i);
  if (i >= 0) console.log(un.slice(Math.max(0, i - 300), i + 1200).replace(/\s+/g, ' '));
}
