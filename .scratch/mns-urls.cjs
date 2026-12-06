const fs = require('fs');
const t = fs.readFileSync(process.argv[2], 'utf8');
const urls = [...new Set((t.match(/https?:\/\/[^"'\\\s<>]{4,140}/g) || []))]
  .filter((u) => !/_next|google|fonts|w3\.org|schema\.org|discord|twitter|instagram|tiktok|youtube|cloudflare|googletagmanager|gstatic/.test(u));
console.log(urls.slice(0, 60).join('\n'));
const apis = [...new Set((t.match(/\/api\/[^"'\\\s<>]{0,100}/g) || []))];
console.log('--- api paths ---');
console.log(apis.slice(0, 60).join('\n'));
