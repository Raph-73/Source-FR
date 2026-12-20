#!/usr/bin/env node
// Scratch verification of the Metaflix module against the new official host.
const fs = require('fs');
const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));
const { probe } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'media_probe.cjs'));

const MODULE = path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js');

async function timed(label, fn) {
  const t0 = Date.now();
  try {
    const r = await fn();
    return { label, ms: Date.now() - t0, ok: true, r };
  } catch (e) {
    return { label, ms: Date.now() - t0, ok: false, err: String(e && e.message || e).slice(0, 200) };
  }
}

async function main() {
  const ctx = loadModule(MODULE, { verbose: false });

  const home = await timed('discoveryHome', () => call(ctx, 'discoveryHome', [], 15000));
  console.log(home.label, home.ms + 'ms', home.ok ? (home.r.sections || []).length + ' sections: ' + (home.r.sections || []).map(s => s.id + '/' + s.items.length).join(', ') : 'FAIL ' + home.err);

  const search = await timed('searchResults Matrix', () => call(ctx, 'searchResults', ['Matrix'], 15000));
  console.log(search.label, search.ms + 'ms', search.ok ? search.r.length + ' cards, first=' + JSON.stringify(search.r[0] && { href: search.r[0].href, title: search.r[0].title, year: search.r[0].year }) : 'FAIL ' + search.err);

  const det = await timed('extractDetails movie-603', () => call(ctx, 'extractDetails', ['movie-603'], 15000));
  console.log(det.label, det.ms + 'ms', det.ok ? JSON.stringify({ title: det.r.title, year: det.r.year, duration: det.r.duration, url: det.r.url, image: String(det.r.image || '').slice(0, 45) }) : 'FAIL ' + det.err);

  const detTv = await timed('extractDetails tv-37854', () => call(ctx, 'extractDetails', ['tv-37854'], 15000));
  console.log(detTv.label, detTv.ms + 'ms', detTv.ok ? JSON.stringify({ title: detTv.r.title, seasons: detTv.r.seasons, episodes: detTv.r.episodes, duration: detTv.r.duration }) : 'FAIL ' + detTv.err);

  const eps = await timed('extractEpisodes tv-60059', () => call(ctx, 'extractEpisodes', ['tv-60059'], 35000));
  console.log(eps.label, eps.ms + 'ms', eps.ok ? eps.r.length + ' episodes, first=' + JSON.stringify({ href: eps.r[0].href, title: eps.r[0].title, season: eps.r[0].season, number: eps.r[0].number, runtime: eps.r[0].runtime }) : 'FAIL ' + eps.err);

  const feed = await timed('discoveryFeed recent p1', () => call(ctx, 'discoveryFeed', ['recent', 1], 15000));
  console.log(feed.label, feed.ms + 'ms', feed.ok ? feed.r.items.length + ' items, hasMore=' + feed.r.hasMore : 'FAIL ' + feed.err);

  for (const [label, href] of [
    ['film Matrix (movie-603)', 'movie-603'],
    ['serie One Piece S1E1 (tv-37854-s1e1)', 'tv-37854-s1e1'],
    ['serie Better Call Saul S1E1 (tv-60059-s1e1)', 'tv-60059-s1e1']
  ]) {
    const s = await timed('extractStreamUrl ' + label, () => call(ctx, 'extractStreamUrl', [href, 'dub'], 30000));
    if (!s.ok) { console.log(s.label, s.ms + 'ms FAIL', s.err); continue; }
    const r = s.r;
    console.log(s.label, s.ms + 'ms', 'default=', r.defaultQuality, 'streamType=', r.streamType, 'provider=', r.provider, 'error=', r.error && r.error.message);
    console.log('  url=', String(r.url || '').slice(0, 120));
    console.log('  streams=', JSON.stringify(r.streams).slice(0, 200));
    console.log('  qualities=', (r.qualities || []).map(q => q.label + ' ref=' + ((q.headers || {}).Referer || '-')).join(' | '));
    console.log('  servers=', (r.servers || []).map(x => x.name + '/' + x.streamType + '/' + x.lang + '/subs=' + (x.subtitles || []).length).join(' , '));
    console.log('  subtitles=', (r.subtitles || []).length, 'intro=', JSON.stringify(r.intro || null));
    for (const q of (r.qualities || []).slice(0, 3)) {
      try {
        const p = await probe(q.url, q.headers || {}, 'video');
        console.log('  probe', q.label, '=>', p);
      } catch (e) {
        console.log('  probe', q.label, '=> FAIL', String(e && e.message || e).slice(0, 160));
      }
    }
  }

  // Simulate an outdated built-in domain: siteBase must read metaflix.live/status.json.
  const source = fs.readFileSync(MODULE, 'utf8');
  const stale = ctxStale = loadModule(source
    .replace("var SITE = 'https://metaflix.cc';", "var SITE = 'https://metaflix.fr';")
    .replace("var OFFICIAL_DIRECTORY = 'https://metaflix.live';", "var OFFICIAL_DIRECTORY = 'https://metaflix.live';"), { verbose: false });
  const staleDetail = await timed('stale SITE -> details', () => call(stale, 'extractDetails', ['movie-603'], 15000));
  console.log(staleDetail.label, staleDetail.ms + 'ms', staleDetail.ok ? JSON.stringify({ title: staleDetail.r.title, url: staleDetail.r.url }) : 'FAIL ' + staleDetail.err);

  // Simulate an unreachable official directory: must keep the built-in metaflix.cc.
  const noDir = loadModule(source.replace("var OFFICIAL_DIRECTORY = 'https://metaflix.live';", "var OFFICIAL_DIRECTORY = 'https://metaflix.invalid';"), { verbose: false });
  const noDirDet = await timed('unreachable directory -> details', () => call(noDir, 'extractDetails', ['movie-603'], 15000));
  console.log(noDirDet.label, noDirDet.ms + 'ms', noDirDet.ok ? JSON.stringify({ title: noDirDet.r.title, url: noDirDet.r.url }) : 'FAIL ' + noDirDet.err);
}

main().catch(e => { console.error('VERIFY FAIL', e); process.exitCode = 1; });
