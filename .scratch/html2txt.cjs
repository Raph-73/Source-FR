const fs = require('fs');
const h = fs.readFileSync('.scratch/synthetiq-modules.html', 'utf8');
const t = h
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, '\n')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/\n{2,}/g, '\n');
fs.writeFileSync('.scratch/synthetiq-modules.txt', t);
console.log(t.length);
