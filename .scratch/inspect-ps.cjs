const fs = require('fs');
const path = require('path');
const file = path.join(process.env.TEMP, 'ps-serie.html');
const h = fs.readFileSync(file, 'utf8');
for (const k of ['\\"manga\\":', '\\"description\\":', '\\"categories\\":', '\\"chapters\\":', '\\"status\\":', '\\"author\\":', '\\"manga\\"']) {
  const i = h.indexOf(k);
  console.log('===', k, i);
  if (i >= 0) console.log(h.slice(Math.max(0, i - 300), i + 700));
}
