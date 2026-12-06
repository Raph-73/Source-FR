const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
(async () => {
  const r = await fetch('https://uqload.vc/9b72wuyxhhru.html', { headers: { 'User-Agent': UA, Referer: 'https://uqload.vc/' } });
  const t = await r.text();
  const all = [...t.matchAll(/\}\('([\s\S]{200,}?)',(\d+),(\d+),'/g)];
  console.log('packed blocks', all.length);
  for (const [idx, m] of all.entries()) {
    const start = m.index + m[0].length;
    const tail = t.slice(start, start + 200000);
    const e = tail.match(/^([\s\S]{100,}?)'\.split\('\|'\)/);
    console.log(`block ${idx}: radix=${m[2]} count=${m[3]} encLen=${m[1].length} dictFound=${!!e} dictLen=${e ? e[1].split('|').length : 0}`);
    if (e) {
      const d = e[1].split('|');
      console.log('  dict[59]=', JSON.stringify(d[59]), 'dict[85]=', JSON.stringify(d[85]), 'dict[0]=', JSON.stringify(d[0]));
      console.log('  enc head:', m[1].slice(0, 100));
      console.log('  enc tail:', m[1].slice(-100));
      console.log('  after dict:', tail.slice(e[0].length, e[0].length + 80));
    }
  }
  const last = all[all.length - 1];
  if (last) {
    const start = last.index + last[0].length;
    const tail = t.slice(start, start + 200000);
    const e = tail.match(/^([\s\S]{100,}?)'\.split\('\|'\)/);
    console.log('\nFULL SCRIPT CONTEXT:');
    console.log(t.slice(Math.max(0, last.index - 300), start + 300).slice(0, 800));
  }
})();
