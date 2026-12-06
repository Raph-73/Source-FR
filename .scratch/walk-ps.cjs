const fs = require('fs');
const path = require('path');

function jsonWalk(text, startIdx) {
  const open = text.indexOf('{', startIdx);
  let depth = 0, quoted = false, esc = false;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return text.slice(open, i + 1); }
  }
  return null;
}

const raw = fs.readFileSync(path.join(process.env.TEMP, 'ps-serie.html'), 'utf8');
const un = raw.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
const i = un.indexOf('"manga":{');
console.log('manga idx', i);
const slice = jsonWalk(un, i);
console.log('slice len', slice && slice.length);
try {
  const m = JSON.parse(slice);
  console.log('keys', Object.keys(m));
  console.log('title', m.title, 'status', m.status, 'type', m.type, 'desc', m.description && m.description.slice(0, 80));
  console.log('chapters', m.chapters.length, m.chapters[0], m.chapters.at(-1));
} catch (e) {
  console.log('parse fail', e.message);
  console.log(slice && slice.slice(0, 300));
  console.log(slice && slice.slice(-300));
}
