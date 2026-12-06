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
const t = flightText(html);
const obj = JSON.parse(extractJsonAfter(t, process.argv[3] || '"anime":'));
const o = obj.options || obj;
const names = (o.EPISODES_OPTIONS || {}).names || [];
console.log('names length', names.length);
let start = -1;
for (let i = 0; i <= names.length; i++) {
  const filled = i < names.length && names[i];
  if (filled && start < 0) start = i;
  if (!filled && start >= 0) { console.log('filled block', start, '..', i - 1, '(' + (i - start) + ')', JSON.stringify(names[start])); start = -1; }
}
for (const s of o.saisons || []) {
  console.log('season', s.id, s.name, 'count', s.episodesCount, 'noName', s.noName, 'episodesName', (s.episodesName || []).length);
}
