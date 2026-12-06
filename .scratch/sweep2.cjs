#!/usr/bin/env node
/* Sweep known movies through the current CineRegal module. */
const path = require('node:path');
const { loadModule, call } = require(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const MOVIES = [
  [603, 'The Matrix'],
  [27205, 'Inception'],
  [157336, 'Interstellar'],
  [438631, 'Dune'],
  [693134, 'Dune 2'],
  [19995, 'Avatar'],
  [245891, 'John Wick'],
  [238, 'Le Parrain'],
  [680, 'Pulp Fiction'],
  [872585, 'Oppenheimer'],
  [346698, 'Barbie'],
  [361743, 'Top Gun Maverick'],
  [634649, 'Spider-Man No Way Home'],
  [299534, 'Avengers Endgame'],
  [597, 'Titanic'],
  [155, 'The Dark Knight'],
  [550, 'Fight Club'],
  [122, 'Le Retour du Roi'],
  [120, 'La Communaute de l Anneau'],
  [76600, 'Avatar 2'],
];

(async () => {
  const ctx = loadModule(path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'Cineregal', 'index.js'), { verbose: false });
  let ok = 0;
  for (const [id, name] of MOVIES) {
    const t0 = Date.now();
    try {
      const r = await call(ctx, 'extractStreamUrl', ['movie-' + id, 'sub'], 45000);
      const routes = (r && r.streams) ? r.streams.length / 2 : 0;
      const first = r && r.url ? r.url.replace(/[?].*$/, '') : '';
      const label = routes ? `OK ${routes} stream(s) ${first}` : 'FAIL ' + ((r && r.error && r.error.message) || 'no streams');
      if (routes) ok++;
      console.log(`${name} (${id}) ${Date.now() - t0}ms ${label}`);
    } catch (e) {
      console.log(`${name} (${id}) ${Date.now() - t0}ms THROW ${e.message}`);
    }
  }
  console.log(`\n${ok}/${MOVIES.length} resolved`);
})();
