const fs = require('fs');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
function unpack(html) {
  const text = String(html);
  const m = text.match(/\}\('([\s\S]{200,}?)',(\d+),(\d+),'/);
  if (!m) return '';
  const start = text.indexOf(m[0]) + m[0].length;
  const e = text.slice(start, start + 200000).match(/^([\s\S]{100,}?)'\.split\('\|'\)/);
  if (!e) return '';
  let enc = m[1];
  const radix = parseInt(m[2], 10);
  let count = parseInt(m[3], 10);
  const dict = e[1].split('|');
  while (count-- > 0) if (dict[count]) enc = enc.replace(new RegExp('\b' + count.toString(radix) + '\b', 'g'), dict[count]);
  return enc;
}
(async () => {
  const r = await fetch('https://uqload.vc/9b72wuyxhhru.html', { headers: { 'User-Agent': UA, Referer: 'https://uqload.vc/' } });
  const t = await r.text();
  const dec = unpack(t);
  fs.writeFileSync('.scratch/uq-unpacked.txt', dec);
  console.log('decoded len', dec.length);
  console.log(dec.slice(0, 1200));
  console.log('\n--- m3u8 occurrences ---');
  const re = /.{80}\.m3u8.{120}/g; let m;
  while ((m = re.exec(t))) console.log(m[0].replace(/\s+/g, ' '));
})();
