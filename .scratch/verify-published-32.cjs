const crypto = require('node:crypto');

const commit = '93a4968';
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
  if (repository.bundle.version !== 32) throw new Error('Published repository is not bundle 32');
  if (repository.modules.length !== 8) throw new Error('Published module count is not 8');
  console.log('PASS published repository.json declares bundle 32 with 8 modules');

  const files = [repository.bundle, ...repository.modules];
  for (const entry of files) {
    const relative = entry.packagePath.replace(/^\/Raph-73\/Source-FR\/main\//, '');
    const bytes = await read(base + relative);
    const actual = sha256(bytes);
    if (actual !== entry.sha256) throw new Error('SHA-256 mismatch for ' + relative);
    console.log('PASS ' + relative + ' ' + actual);
  }
  console.log('ALL PUBLISHED BUNDLE 32 FILES VERIFIED');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
