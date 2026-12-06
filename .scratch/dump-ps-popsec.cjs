const fs = require('fs');
const h = fs.readFileSync(process.env.TEMP + '/ps-home2.html', 'utf8');
const un = h.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
const i = un.indexOf('"title":"Populaire aujourd\'hui"');
console.log('idx', i);
console.log(un.slice(i - 2600, i + 100).replace(/\s+/g, ' '));
