const path = require('path');
const fs = require('fs');
const { makeFetchv2, makeCookieJar } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const fetchv2 = makeFetchv2(makeCookieJar());

function flightText(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m, out = '';
  while ((m = re.exec(html)) !== null) {
    try { out += JSON.parse(m[1]); } catch (_) { /* ignore */ }
  }
  return out;
}

(async () => {
  const url = process.argv[2] || 'https://www.mugiwara-no-streaming.com/catalogue/frieren';
  const r = await fetchv2(url, {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/json;q=0.9,*/*;q=0.8',
    'Accept-Language': 'fr-FR,fr;q=0.9',
    'Referer': 'https://www.mugiwara-no-streaming.com/'
  }, 'GET', null, { timeoutMs: 15000 });
  const text = await r.text();
  console.log('status', r.status, 'bytes', text.length, 'ct', r.headers['content-type']);
  fs.writeFileSync(path.join(__dirname, 'mns-rt-debug.html'), text);
  const flight = flightText(text);
  console.log('flight', flight.length, 'marker', flight.indexOf('"anime":{"anime":'));
  const i = flight.indexOf('"anime":{"anime":');
  if (i >= 0) console.log(flight.slice(i, i + 300));
  console.log('raw marker', text.indexOf('__next_f'));
  console.log(text.slice(0, 300));
})().catch((e) => console.error('ERR', e));
