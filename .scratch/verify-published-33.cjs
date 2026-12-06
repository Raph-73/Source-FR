const crypto = require('node:crypto');

const commit = 'ff9cf01';
const base = 'https://raw.githubusercontent.com/Raph-73/Source-FR/' + commit + '/';

async function read(url) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + url);
  return Buffer.from(await response.arrayBuffer());
}

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

(async () => {
  const repositoryBytes = await read(base + 'repository.json');
  const repository = JSON.parse(repositoryBytes.toString('utf8'));
  if (repository.bundle.version !== 33) throw new Error('Published repository is not bundle 33');
  if (repository.modules.length !== 8) throw new Error('Published module count is not 8');
  const poseidon = repository.modules.find(module => module.moduleId === 'poseidon-scans-v1');
  if (!poseidon || poseidon.version !== '1.0.0-beta.2') throw new Error('Published Poseidon Scan is not beta.2');
  console.log('PASS published repository.json declares bundle 33 with Poseidon Scan beta.2');

  const files = [repository.bundle, ...repository.modules];
  for (const entry of files) {
    const relative = entry.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, '');
    const bytes = await read(base + relative);
    const actual = sha256(bytes);
    if (actual !== entry.sha256) throw new Error('SHA-256 mismatch for ' + relative);
    console.log('PASS ' + relative + ' ' + actual);
  }
  console.log('ALL PUBLISHED BUNDLE 33 FILES VERIFIED');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
