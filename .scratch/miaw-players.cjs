const fs = require('node:fs');
const h = fs.readFileSync(process.argv[2], 'utf8');

// RSC flight rows look like: 13:[...]
const rows = h.split('self.__next_f.push([1,"');
for (const row of rows) {
  if (!row.includes('"players"')) continue;
  const at = row.indexOf('"players"');
  console.log(row.slice(Math.max(0, at - 400), at + 5000));
  break;
}
