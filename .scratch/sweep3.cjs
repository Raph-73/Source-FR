#!/usr/bin/env node
/* Sweep current CineRegal module over new/popular movies and TV episodes. */
const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const MOVIES = [
  [1058424, 'Hope'], [969681, 'Spider-Man BND'], [1101412, 'Fall 2'], [1400940, 'Clayface'],
  [1368337, 'L Odyssee'], [1291595, 'Insidious'], [1514026, 'Buddy'], [1148365, 'Matchbox'],
  [1423191, 'Resident Evil'], [1232569, 'Pinocchio'], [1384216, 'Dog Stars'], [791523, 'Wildwood'],
  [1561726, 'Masterplan'], [1657630, 'El despertar'], [1228834, 'The Fix'], [1283515, 'Verity'],
  [1294189, 'Mongoose'], [1153576, 'Street Fighter'], [1236045, 'Animals'], [1712451, 'Resident Dead'],
];
const TV = [
  [1396, 1, 1, 'Breaking Bad'], [1399, 1, 1, 'GoT'], [66732, 1, 1, 'Stranger Things'],
  [100088, 1, 1, 'Last of Us'], [37854, 1, 1, 'One Piece'], [94605, 1, 1, 'Arcane'],
];

async function run(ctx, href, name) {
  const t0 = Date.now();
  try {
    const r = await call(ctx, 'extractStreamUrl', [href, 'sub'], 45000);
    const routes = (r && r.streams) ? r.streams.length / 2 : 0;
    const first = r && r.url ? r.url.replace(/[?].*$/, '') : '';
    const ok = routes > 0;
    console.log(`${name} ${Date.now() - t0}ms ${ok ? 'OK' : 'FAIL'} ${routes ? routes + ' route(s) ' + first : ''} ${r && r.lang ? 'lang=' + r.lang : ''}`);
    return ok;
  } catch (e) {
    console.log(`${name} ${Date.now() - t0}ms THROW ${e.message}`);
    return false;
  }
}

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  let ok = 0, total = 0;
  for (const [id, name] of MOVIES) { total++; if (await run(ctx, 'movie-' + id, name + ' (' + id + ')')) ok++; }
  for (const [id, s, e, name] of TV) { total++; if (await run(ctx, `tv-${id}-s${s}e${e}`, name + ' S' + s + 'E' + e)) ok++; }
  console.log(`\n${ok}/${total} resolved`);
})();
