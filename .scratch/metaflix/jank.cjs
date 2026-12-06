#!/usr/bin/env node
// Measures event-loop stalls while the Metaflix module handlers run.
const path = require('path');
const { loadModule, call } = require(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'tools', 'local_runtime.cjs'));

const ctx = loadModule(path.join(__dirname, '..', '..', 'Synthetiq-Module-Making-Kit', 'Metaflix', 'index.js'), { verbose: false });

let last = Date.now(), maxGap = 0, ticks = 0;
const timer = setInterval(() => {
  const now = Date.now();
  maxGap = Math.max(maxGap, now - last);
  last = now;
  ticks++;
}, 10);

async function measure(label, fn) {
  maxGap = 0; ticks = 0; last = Date.now();
  const t0 = Date.now();
  await fn();
  const ms = Date.now() - t0;
  console.log(label, ms + 'ms', 'maxLoopGap', maxGap + 'ms', 'ticks', ticks);
}

async function main() {
  await measure('discoveryHome (cold)', () => call(ctx, 'discoveryHome', [], 12000));
  await measure('search cold', () => call(ctx, 'searchResults', ['The Mentalist'], 12000));
  await measure('details', () => call(ctx, 'extractDetails', ['tv-60059'], 12000));
  await measure('episodes (6 seasons)', () => call(ctx, 'extractEpisodes', ['tv-60059'], 30000));
  await measure('stream tv', () => call(ctx, 'extractStreamUrl', ['tv-60059-s1e1', 'dub'], 25000));
  await measure('feed page 2', () => call(ctx, 'discoveryFeed', ['recent', 2], 12000));
  clearInterval(timer);
}
main().catch(e => { clearInterval(timer); console.error('FAIL', e); process.exitCode = 1; });
