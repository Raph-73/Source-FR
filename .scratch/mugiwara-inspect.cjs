const fs = require('fs');
const html = fs.readFileSync(process.argv[2] || '.scratch/mugiwara-page.html', 'utf8');
let out = '';
const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
let m;
while ((m = re.exec(html)) !== null) {
  try { out += JSON.parse(m[1]); } catch (_) {}
}
console.log('flight bytes', out.length);
for (const key of ['"saisons"', 'anilist.co/anime', 'myanimelist.net/anime', '"idAnime"', '"licences"', '"lignesFiche"']) {
  const i = out.indexOf(key);
  console.log('==', key, 'at', i);
  if (i >= 0) console.log(out.slice(Math.max(0, i - 200), i + 420).replace(/\n/g, ' '));
}
