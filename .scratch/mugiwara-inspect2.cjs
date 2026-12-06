const fs = require('fs');
for (const file of process.argv.slice(2)) {
  let html = '';
  try { html = fs.readFileSync(file, 'utf8'); } catch (e) { console.log(file, 'missing'); continue; }
  let out = '';
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    try { out += JSON.parse(m[1]); } catch (_) {}
  }
  const links = [...new Set(out.match(/https:\/\/(?:anilist\.co\/anime|myanimelist\.net\/anime)\/\d+/g) || [])];
  console.log('==', file, 'flight', out.length, 'links', links.join(' ') || 'none');
  const i = out.indexOf('"saisons"');
  if (i >= 0) console.log(out.slice(i, i + 900).replace(/\n/g, ' '));
}
