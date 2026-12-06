#!/usr/bin/env node
/* Traces every fetch the module makes for one title. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { makeFetchv2, makeCookieJar, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const mod = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js');

(async () => {
  const jar = makeCookieJar();
  const base = makeFetchv2(jar);
  const sandbox = { console: { log: () => {}, warn: () => {}, error: () => {} }, globalThis: {} };
  sandbox.globalThis.fetchv2 = async function (url, headers, method, body, options) {
    const t0 = Date.now();
    let res;
    try {
      res = await base(url, headers, method, body, options);
    } catch (e) {
      console.log('ERR  ' + method + ' ' + url.slice(0, 140) + ' ' + e.message);
      throw e;
    }
    const len = res && typeof res.body === 'string' ? res.body.length : 0;
    console.log(String(res.status).padEnd(4) + ' ' + (method || 'GET').padEnd(4) + ' ' + String(len).padStart(7) + 'b ' +
      (Date.now() - t0) + 'ms ' + url.slice(0, 150));
    return res;
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext('var fetchv2 = globalThis.fetchv2;', ctx);
  vm.runInContext(fs.readFileSync(mod, 'utf8'), ctx, { filename: 'cineregal.js' });

  const out = await call(ctx, 'extractStreamUrl', [process.argv[2] || 'movie-1400940', 'dub'], 60000);
  console.log('\nresult:', JSON.stringify(out).slice(0, 500));
})();
