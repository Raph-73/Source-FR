const fs = require('fs');

function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) {
    try { out += JSON.parse(m[1]); } catch (_) { /* ignore */ }
  }
  return out;
}

function extractJsonAfter(text, marker) {
  const i = text.indexOf(marker);
  if (i < 0) return null;
  const start = text.indexOf('{', i + marker.length);
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return text.slice(start, k + 1); }
  }
  return null;
}

const html = fs.readFileSync(process.argv[2], 'utf8');
const text = flightText(html);
console.log('flight length', text.length);
for (const k of ['animeServer', '"films"', 'FILM_OPTIONS', '"anime":']) {
  const i = text.indexOf(k);
  console.log('==', k, i);
}
const raw = extractJsonAfter(text, '"animeServer":');
if (raw) {
  const obj = JSON.parse(raw);
  console.log('keys', Object.keys(obj));
  console.log(JSON.stringify(obj).slice(0, 2500));
} else {
  const alt = extractJsonAfter(text, '"anime":');
  if (alt) console.log('anime json', JSON.stringify(JSON.parse(alt)).slice(0, 2000));
}
