const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Franime', 'index.js'));
  const home = await call(ctx, 'discoveryHome', [], 30000);
  const hero = (home.sections || []).find(s => s.style === 'hero');
  console.log('sections:', home.sections.map(s => s.id + '/' + s.style + '/' + s.items.length).join(', '));
  for (const item of (hero ? hero.items : [])) {
    console.log('-', item.title, '| image=', item.image.slice(0, 95), '| poster=', (item.poster || '').slice(0, 60), '| backdrop=', (item.backdrop || '').slice(0, 50));
  }
})().catch(e => { console.error('FAILED', e); process.exitCode = 1; });
