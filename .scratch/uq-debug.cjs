const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
(async () => {
  const r = await fetch('https://uqload.vc/9b72wuyxhhru.html', { headers: { 'User-Agent': UA, Referer: 'https://uqload.vc/' } });
  const t = await r.text();
  const m = t.match(/\}\('([\s\S]{200,}?)',(\d+),(\d+),'/);
  const start = t.indexOf(m[0]) + m[0].length;
  const e = t.slice(start, start + 200000).match(/^([\s\S]{100,}?)'\.split\('\|'\)/);
  const dict = e[1].split('|');
  const radix = parseInt(m[2], 10);
  let count = parseInt(m[3], 10);
  let enc = m[1];
  console.log('radix', radix, 'count', count, 'dictlen', dict.length, 'enc', enc.length);
  console.log('has 1n token?', /\b1n\b/.test(enc), 'matches', (enc.match(/\b1n\b/g)||[]).length, 'dict59', dict[59]);
  console.log('has 1m?', /\b1m\b/.test(enc), dict[58]);
  console.log('has 22?', (enc.match(/\b22\b/g)||[]).length, 'dict22', dict[22]);
  let changes = 0;
  const c0 = count;
  while (count-- > 0) {
    if (dict[count]) {
      const re = new RegExp('\b' + count.toString(radix) + '\b', 'g');
      const before = enc;
      enc = enc.replace(re, (v => () => v)(dict[count]));
      if (enc !== before) changes++;
    }
  }
  console.log('changed tokens', changes, 'out len', enc.length);
  console.log(enc.slice(0, 400));
})();
