const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(process.env.TEMP, 'ps-chapter.html'), 'utf8');
const scriptRe = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
let match;
while ((match = scriptRe.exec(html))) {
  try {
    const data = JSON.parse(match[1]);
    if (data['@type'] === 'ComicIssue') console.log(JSON.stringify(data, null, 2));
  } catch (_) {}
}
const backslash = String.fromCharCode(92);
const unescaped = html.split(backslash + '"').join('"').split(backslash + backslash).join(backslash);
for (const key of ['"chapter":{', '"isPremium":', '"premiumUntil":', '"mangaId":']) {
  const index = unescaped.indexOf(key);
  console.log('\n' + key, index);
  if (index >= 0) console.log(unescaped.slice(index, index + 700));
}
