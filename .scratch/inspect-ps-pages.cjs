const fs = require('fs');
const path = require('path');
const h = fs.readFileSync(path.join(process.env.TEMP, 'ps-chapter.html'), 'utf8');
const i = h.indexOf('\\"initialData\\":{\\"images\\":[');
console.log('idx', i);
if (i >= 0) {
  const start = h.indexOf('[', i);
  // find matching ] with escape awareness
  let depth = 0, quoted = false, esc = false, end = -1;
  for (let k = start; k < h.length; k++) {
    const ch = h[k];
    if (quoted) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') { quoted = true; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') { depth--; if (depth === 0) { end = k; break; } }
  }
  console.log('end', end);
  const raw = h.slice(start, end + 1);
  console.log('raw head', raw.slice(0, 300));
  // Unescape the RSC string escaping: \" -> ", \\ -> \
  const unescaped = raw.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  try {
    const arr = JSON.parse(unescaped);
    console.log('parsed', arr.length, arr[0], arr[arr.length - 1]);
  } catch (e) { console.log('parse fail', e.message); }
}
