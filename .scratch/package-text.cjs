const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { zip } = require('../Synthetiq-Module-Making-Kit/tools/zip.cjs');

const args = {};
process.argv.slice(2).forEach((arg, index, list) => {
  if (arg.startsWith('--')) args[arg.slice(2)] = list[index + 1];
});
const dir = path.resolve(args.dir || '.');
const version = args.version || '0.0.0-dev';
const identity = args.identity || 'PENDING-OWNER-ALLOCATION';
const number = String(args.number || '0');
const icon = args.icon || '';
if (!/^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/.test(version)) throw new Error('Invalid version');

let manifest = JSON.parse(fs.readFileSync(path.join(dir, 'module.json'), 'utf8'));
manifest.moduleVersion = version;
if (args.identity) manifest.moduleIdentity = identity;
if (args.number) manifest.moduleIdentityNumber = Number(number);
if (icon && manifest.presentation) manifest.presentation.iconUrl = icon;
if (manifest.contentType !== 'text') throw new Error('This packager is for text modules only');
if (Number(manifest.contractVersion) !== 4) throw new Error('contractVersion must be 4');
if (!manifest.id || !/^[a-z0-9][a-z0-9-]*$/.test(manifest.id)) throw new Error('Invalid module id');
if (!manifest.moduleFamilyId || !manifest.moduleIdentity) throw new Error('Missing module identity');
if (!Number.isInteger(manifest.moduleIdentityNumber) || manifest.moduleIdentityNumber <= 0) throw new Error('Invalid identity number');
if (!['stable', 'beta', 'nightly'].includes(manifest.releaseTrack)) throw new Error('Invalid release track');
if (manifest.config?.runtime?.entry !== 'index.js' || manifest.config?.runtime?.mode !== 'local') {
  throw new Error('A local index.js runtime is required');
}
if (JSON.stringify(manifest).includes('{{')) throw new Error('Unresolved manifest placeholder');

const finalManifest = JSON.stringify(manifest, null, 2) + '\n';
const source = fs.readFileSync(path.join(dir, 'index.js'));
const stage = path.join(dir, 'dist', 'stage');
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
fs.writeFileSync(path.join(stage, 'module.json'), finalManifest);
fs.copyFileSync(path.join(dir, 'index.js'), path.join(stage, 'index.js'));

const name = (manifest.name || manifest.id).replace(/[^A-Za-z0-9._-]+/g, '');
const zipPath = path.join(dir, 'dist', name + '-' + version + '.zip');
fs.mkdirSync(path.dirname(zipPath), { recursive: true });
fs.writeFileSync(zipPath, zip({ 'module.json': finalManifest, 'index.js': source }));
const sha = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
fs.writeFileSync(zipPath + '.sha256', sha + '  ' + path.basename(zipPath) + '\n');
console.log('ZIP:    ' + zipPath);
console.log('SHA256: ' + sha);
console.log('id=' + manifest.id + '  version=' + version + '  identity=' + manifest.moduleIdentity + '  type=text');
