const fs = require('node:fs');
const b = fs.readFileSync(process.env.LOCALAPPDATA + '\\Programs\\Synthetiq Player\\data\\app.so');
const s = b.toString('latin1');
let i = 0;
let n = 0;
while ((i = s.indexOf('VF', i)) !== -1) {
  const before = s.slice(Math.max(0, i - 60), i);
  const after = s.slice(i + 2, i + 62);
  console.log('@' + i, JSON.stringify((before + '[VF]' + after).replace(/[\x00-\x1f\x7f]/g, '.')));
  i += 2; n++;
  if (n > 40) break;
}
