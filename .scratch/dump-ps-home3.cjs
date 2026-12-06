const fs = require('fs');
const h = fs.readFileSync(process.env.TEMP + '/ps-home2.html', 'utf8');
const t = [...h.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim());
console.log([...new Set(t)].join('\n'));
console.log('--- api paths');
const s = new Set();
for (const m of h.matchAll(/\/api\/[A-Za-z0-9_\/?=&.-]+/g)) s.add(m[0]);
console.log([...s].filter(x => !/covers|banners|avatar|analytics/.test(x)).join('\n'));
