const fs = require('fs');
const path = require('path');
const h = fs.readFileSync(path.join(process.env.TEMP, 'ps-chapter.html'), 'utf8');
const idx = h.indexOf('initialData');
console.log('idx', idx);
console.log(h.slice(idx - 200, idx + 1600));
console.log('--- occurrences of originalUrl', (h.match(/originalUrl/g) || []).length);
