const path = require('node:path');
const https = require('node:https');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

function get(url, headers) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const h = Object.assign({}, headers || {});
    const req = https.request(u, { method: 'GET', headers: h }, (res) => {
      let n = 0, head = '';
      res.on('data', (c) => { n += c.length; if (head.length < 300) head += c.toString('utf8').slice(0, 300 - head.length); });
      res.on('end', () => resolve({ status: res.statusCode, ct: res.headers['content-type'] || '', len: n, head }));
      res.on('error', (e) => resolve({ status: res.statusCode || 0, err: e.message, len: n, head }));
    });
    req.on('error', (e) => resolve({ status: 0, err: e.message }));
    req.setTimeout(15000, () => { req.destroy(); resolve({ status: 0, err: 'timeout' }); });
    req.end();
  });
}

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Miaw', 'index.js'));
  const out = await call(ctx, 'extractStreamUrl', ['tv-1668-s1e2', 'sub'], 40000);
  console.log('type', out.streamType, 'quality', out.quality, 'url', out.url);
  console.log('headers', JSON.stringify(out.headers));
  console.log('qualities', (out.qualities || []).map((q) => q.label + ' ' + q.url.slice(0, 80)));
  console.log('immediate', await get(out.url, out.headers));
  await new Promise((r) => setTimeout(r, 1200));
  console.log('after 1.2s', await get(out.url, out.headers));
  const v = (out.qualities || []).find((q) => /Auto|720p/.test(q.label));
  if (v && v.url !== out.url) console.log('other', v.label, await get(v.url, v.headers));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
