const path = require('node:path');
const https = require('node:https');
const root = path.join(__dirname, '..');
const { loadModule, call } = require(path.join(root, 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const UA_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const SETS = {
  none: {},
  exo: { 'User-Agent': 'ExoPlayerLib/2.19.1 (Linux; Android 14)' },
  chrome: { 'User-Agent': UA_CHROME, 'Accept': '*/*' },
  chromeMiawRef: { 'User-Agent': UA_CHROME, 'Accept': '*/*', 'Referer': 'https://miaw.tv/' },
  appCfg: { 'User-Agent': UA_CHROME },
  ff: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0', 'Accept': '*/*', 'Referer': 'https://vidzy.cc/' }
};

function get(url, headers, range) {
  return new Promise((resolve) => {
    const h = Object.assign({}, headers || {});
    if (range) h.Range = range;
    const req = https.request(new URL(url), { method: 'GET', headers: h }, (res) => {
      let n = 0, s = '';
      res.on('data', (c) => { n += c.length; if (s.length < 100) s += c.toString('latin1'); if (n > 120000) res.destroy(); });
      res.on('close', () => resolve({ status: res.statusCode || 0, n, s, ct: res.headers['content-type'] }));
    });
    req.on('error', (e) => resolve({ status: 0, n: 0, s: 'ERR ' + e.message }));
    req.setTimeout(25000, () => { req.destroy(); resolve({ status: 0, n: 0, s: 'timeout' }); });
    req.end();
  });
}

(async () => {
  const ctx = loadModule(path.join(root, 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const t = Date.now();
  const out = await call(ctx, 'extractStreamUrl', ['tv-60059-s1e1', 'dub'], 60000);
  console.log('resolve', Date.now() - t, 'ms; default', out && out.quality, 'servers', out && out.servers && out.servers.map((s) => s.name));
  for (const s of (out.servers || [])) {
    const range = /mp4/i.test(s.streamType) ? 'bytes=0-1' : null;
    const row = [];
    for (const [name, hs] of Object.entries(SETS)) {
      const r = await get(s.url, hs, range);
      row.push(`${name}=${r.status}${r.status === 200 || r.status === 206 ? (/#EXTM3U/.test(r.s) ? ':hls' : ':ok') : ''}`);
    }
    console.log(s.name.padEnd(10), s.streamType, '|', row.join(' '));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
