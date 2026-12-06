const fs = require('node:fs');
const b = fs.readFileSync(process.env.LOCALAPPDATA + '\\Programs\\Synthetiq Player\\data\\app.so');
const s = b.toString('latin1');
const terms = ['VOST', 'Version', 'version', 'originale', 'Original', 'doubl', 'Doubl', 'sous-titr', 'Sous-titr', 'langue', 'Langue', 'Audio et', 'piste', 'Piste', 'VF ', ' VF', '(VF', 'VO)'];
for (const q of terms) {
  let i = 0, c = 0;
  while ((i = s.indexOf(q, i)) !== -1 && c < 8) {
    const before = s.slice(Math.max(0, i - 70), i);
    const after = s.slice(i + q.length, i + q.length + 90);
    const clean = (t) => t.replace(/[\x00-\x1f\x7f]/g, '');
    console.log(JSON.stringify(q), '@' + i, JSON.stringify((clean(before) + '[' + q + ']' + clean(after)).slice(0, 200)));
    i += q.length; c++;
  }
}
