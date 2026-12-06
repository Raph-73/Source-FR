const fs = require('fs');

function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) {
    try { out += JSON.parse(m[1]); } catch (_) { /* ignore */ }
  }
  return out;
}

const t = flightText(fs.readFileSync(process.argv[2], 'utf8'));
for (const k of ['"anime":', '"animeServer":', '"options":', '"saisons":']) {
  let from = 0, n = 0;
  while (n < 3) {
    const i = t.indexOf(k, from);
    if (i < 0) break;
    console.log('==', k, i);
    console.log(t.slice(Math.max(0, i - 220), i + 420).replace(/\s+/g, ' '));
    from = i + k.length;
    n++;
  }
}
