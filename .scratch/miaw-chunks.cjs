const fs = require('node:fs');
const h = fs.readFileSync(process.argv[2], 'utf8');
const set = new Set();
const re = /\/_next\/static\/chunks\/[^"\\?]+\.js/g;
let m;
while ((m = re.exec(h))) set.add(m[0]);
console.log([...set].join('\n'));
