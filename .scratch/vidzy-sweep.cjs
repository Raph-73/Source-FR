#!/usr/bin/env node
/* Sweep vidzy.org embeds for movie ids using curl (Windows schannel passes the CDN). */
const { execFileSync } = require('node:child_process');

function curl(url, extra) {
  const args = ['-sS', '--max-time', '25', '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36'];
  if (extra) args.push(...extra);
  args.push(url);
  try { return execFileSync('curl', args, { maxBuffer: 8 * 1024 * 1024 }).toString('utf8'); }
  catch (e) { return ''; }
}

let gk = '';
function getGk() {
  if (gk) return gk;
  const t = curl('https://heiwastream.fr/api/v1/vidzy-cle', ['-H', 'X-Requested-With: heiwa-web', '-H', 'Accept: application/json', '-e', 'https://heiwastream.fr/']);
  try { gk = JSON.parse(t).gk || ''; } catch (_) {}
  return gk;
}

function withGk(u, key) {
  if (!key) return u;
  return u + (u.includes('?') ? '&' : '?') + 'gk=' + encodeURIComponent(key);
}

(async () => {
  const ids = process.argv.slice(2);
  const list = ids.length ? ids : ['1400940', '1368337', '1514026', '1423191', '1232569', '791523', '1657630', '1228834', '1294189', '1153576', '1236045', '1712451'];
  let ok = 0;
  for (const id of list) {
    const site = curl('https://vidzy.org/movie/' + id + '/vf', ['-e', 'https://cineregal.onl/']);
    const iframe = (site.match(/src="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+)"/) || [])[1];
    if (!iframe) { console.log(id, 'FAIL no-iframe', site.length); continue; }
    const emb = curl(iframe, ['-e', 'https://vidzy.org/']);
    const src = (emb.match(/sources:\s*\[\{src:\s*"([^"]+)"/) || [])[1];
    if (!src) { console.log(id, 'FAIL no-src', emb.length); continue; }
    const signed = withGk(src, getGk());
    const master = curl(signed, ['-e', 'https://vidzy.org/', '-H', 'Accept: application/vnd.apple.mpegurl,*/*']);
    const isMaster = /#EXT-X-STREAM-INF/.test(master);
    const isMedia = /#EXTINF:/.test(master);
    let extra = '';
    if (isMaster) {
      const lines = master.split(/\r?\n/);
      const vi = lines.findIndex((l) => /^#EXT-X-STREAM-INF/i.test(l.trim()));
      const uri = vi >= 0 ? (lines[vi + 1] || '').trim() : '';
      if (uri) {
        const abs = new URL(uri, signed).toString();
        const v = curl(abs, ['-e', 'https://vidzy.org/', '-H', 'Accept: application/vnd.apple.mpegurl,*/*']);
        extra = ' variant=' + (v.match(/#EXT-X-STREAM-INF/) ? 'MASTER-AGAIN' : (/#EXTINF:/.test(v) ? 'media ' + v.length : 'len' + v.length + ' ' + v.slice(0, 30)));
      }
    }
    if (isMedia) ok++;
    console.log(id, isMedia ? 'OK media' : (isMaster ? 'MASTER' : 'FAIL'), emb.length, src.slice(0, 80), extra);
  }
  console.log(ok + '/' + list.length, 'media', 'gk=' + (getGk() ? 'yes' : 'no'));
})();
