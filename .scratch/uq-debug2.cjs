const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
(async () => {
  const r = await fetch('https://uqload.vc/9b72wuyxhhru.html', { headers: { 'User-Agent': UA, Referer: 'https://uqload.vc/' } });
  const t = await r.text();
  const m = t.match(/\}\('([\s\S]{200,}?)',(\d+),(\d+),'/);
  const start = t.indexOf(m[0]) + m[0].length;
  const e = t.slice(start, start + 200000).match(/^([\s\S]{100,}?)'\.split\('\|'\)/);
  const dict = e[1].split('|');
  let enc = m[1];
  console.log('token 59 ->', (59).toString(36), 'dict', JSON.stringify(dict[59]));
  const re = new RegExp('\b' + (59).toString(36) + '\b', 'g');
  console.log('re source', re.source, 'matches', (enc.match(re) || []).length);
  const out = enc.replace(re, dict[59]);
  console.log('out changed?', out !== enc, out.slice(0, 80));
  // try without \b
  console.log('naked replace changed?', enc.replace(/1n/g, 'https') !== enc);
  // sanity literal
  console.log('literal re matches', (enc.match(/\b1n\b/g) || []).length);
})();
