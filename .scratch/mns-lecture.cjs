const fs = require('node:fs');
const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
const files = ['season-blue-box-1.html', 'season-blue-box-2.html', 'season-les-carnets-de-lapothicaire-3.html', 'season-the-detective-is-already-dead-2.html'];
function jsonAfter(text, marker) {
  const i = text.indexOf(marker);
  if (i < 0) return null;
  const start = text.indexOf('{', i + marker.length);
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let k = start; k < text.length; k++) {
    const c = text[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return text.slice(start, k + 1); }
  }
  return null;
}
for (const f of files) {
  const h = fs.readFileSync(f, 'utf8');
  let m, out = '';
  while ((m = re.exec(h)) !== null) { try { out += JSON.parse(m[1]); } catch (_) {} }
  const a = JSON.parse(jsonAfter(out, '"anime":'));
  const eo = a.EPISODES_OPTIONS || {};
  const lec = String(eo.lecture || '');
  console.log('\n===', f, 'lecture len', lec.length);
  console.log('raw', lec);
  console.log('b64url', Buffer.from(lec.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8').slice(0, 400));
}
