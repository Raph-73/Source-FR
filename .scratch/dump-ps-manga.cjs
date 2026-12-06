const fs = require('fs');
const path = require('path');
const h = fs.readFileSync(path.join(process.env.TEMP, 'ps-serie.html'), 'utf8');
const start = h.indexOf('\\"manga\\":{');
console.log('start', start);
console.log(h.slice(start, start + 3500).replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
