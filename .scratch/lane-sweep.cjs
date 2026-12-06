#!/usr/bin/env node
/* Probe fluxora lanes (s1/s2/s3) for a list of tmdb movie ids with the new logic:
 * read const SID, parse INITIAL_PLAY whether object or null, use source choices,
 * retry 202 warming, decode encrypted-source, follow HLS (proxy or stream.fluxora). */
const https = require('node:https');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function req(url, h, m, b) {
  return new Promise((res, rej) => {
    const r = https.request(new URL(url), { method: m || 'GET', headers: Object.assign({ 'User-Agent': UA }, h || {}) }, (x) => {
      const a = [];
      x.on('data', (c) => a.push(c));
      x.on('end', () => res({ s: x.statusCode, h: x.headers, b: Buffer.concat(a) }));
    });
    r.on('error', rej);
    r.setTimeout(20000, () => r.destroy(new Error('t/o')));
    if (b) r.write(b);
    r.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
function b64(s) {
  s = String(s).replace(/\s+/g, '');
  let o = '';
  for (let i = 0; i < s.length; i += 4) {
    const c1 = B64.indexOf(s[i]), c2 = B64.indexOf(s[i + 1]), c3 = B64.indexOf(s[i + 2]), c4 = B64.indexOf(s[i + 3]);
    if (c1 < 0 || c2 < 0) return '';
    o += String.fromCharCode((c1 << 2) | (c2 >> 4));
    if (c3 !== 64) o += String.fromCharCode(((c2 & 15) << 4) | (c3 >> 2));
    if (c4 !== 64) o += String.fromCharCode(((c3 & 3) << 6) | c4);
  }
  return o;
}

async function probeMovie(id) {
  const out = { id, lanes: [], hls: null };
  const page = await req('https://fluxora.sbs/embed/zenix?tmdb=' + id + '&type=movie&lang=vf', { Referer: 'https://cineregal.onl/', Accept: 'text/html' });
  if (page.s !== 200) { out.err = 'embed ' + page.s; return out; }
  const html = page.b.toString('utf8');
  const sid = (html.match(/const\s+SID\s*=\s*"([^"]+)"/) || html.match(/SID\s*=\s*["']([^"']+)/) || [])[1] || '';
  const playM = html.match(/INITIAL_PLAY\s*=\s*(\{[\s\S]*?\}|null)\s*;/);
  let play = null;
  if (playM) { try { play = JSON.parse(playM[1]); } catch (_) {} }
  const choicesM = html.match(/INITIAL_SOURCE_CHOICES\s*=\s*(\[[\s\S]*?\])\s*;/);
  let choices = [];
  if (choicesM) { try { choices = JSON.parse(choicesM[1]); } catch (_) {} }
  out.sid = !!sid;
  out.play = play ? (play.ok === false ? 'ok:false' : (play.stream_url ? 'stream' : 'obj')) : 'null';
  out.lanes = choices.map((c) => c.id + ':' + c.status + (c.selectable ? '+sel' : ''));
  if (!sid) { out.err = 'no sid'; return out; }

  const order = [];
  if (play && play.stream_url) order.push({ lane: play.provider || 'play', stream: play.stream_url });
  for (const c of choices) {
    if (c.selectable && c.id !== 's3') order.push({ lane: c.id });
  }
  // include s3 only if nothing else
  if (!order.length) for (const c of choices) if (c.selectable) order.push({ lane: c.id });

  const seen = {};
  for (const item of order) {
    if (seen[item.lane]) continue;
    seen[item.lane] = true;
    let streamUrl = item.stream || '';
    if (!streamUrl) {
      for (let i = 0; i < 4; i++) {
        const r = await req('https://fluxora.sbs/api/embed-player/play?reader_source=' + item.lane,
          { 'Content-Type': 'application/json', Referer: 'https://fluxora.sbs/embed/zenix', Accept: 'application/json' }, 'POST',
          JSON.stringify({ sid, lang: 'vf', embed_mobile: 0, source: item.lane }));
        let j = null; try { j = JSON.parse(r.b.toString()); } catch (_) {}
        if (j && j.ok && j.stream_url) { streamUrl = j.stream_url; break; }
        if (r.s === 202) { await sleep(1800); continue; }
        break;
      }
    }
    if (!streamUrl) { out.lanes.push(item.lane + '=none'); continue; }
    const sp = await req(streamUrl, { Referer: 'https://fluxora.sbs/embed/zenix', Accept: 'text/html' });
    const m = sp.b.toString('utf8').match(/id="encrypted-source"[^>]*value="([^"]+)"/) || sp.b.toString('utf8').match(/value="([^"]+)"[^>]*id="encrypted-source"/);
    const dec = m ? b64(m[1]) : '';
    if (!/^https:\/\//i.test(dec)) { out.lanes.push(item.lane + '=wrapper:' + dec.slice(0, 40)); continue; }
    const hr = await req(dec, { Referer: 'https://fluxora.sbs/', Accept: 'application/vnd.apple.mpegurl,*/*' });
    const t = hr.b.toString('utf8');
    const isMedia = /#EXTINF:/i.test(t);
    out.lanes.push(item.lane + '=' + hr.s + (isMedia ? ' media' : ' master') + ' ' + dec.replace(/[?].*$/, '').slice(-40));
    if (hr.s === 200 && isMedia) { out.hls = dec; break; }
    if (hr.s === 200 && /#EXT-X-STREAM-INF/i.test(t)) {
      const lines = t.split(/\r?\n/);
      const vi = lines.findIndex((l) => /^#EXT-X-STREAM-INF/i.test(l.trim()));
      const uri = vi >= 0 ? (lines[vi + 1] || '').trim() : '';
      if (uri) {
        const abs = new URL(uri, dec).toString();
        const vr = await req(abs, { Referer: 'https://fluxora.sbs/', Accept: 'application/vnd.apple.mpegurl,*/*' });
        const vt = vr.b.toString('utf8');
        out.lanes.push(' variant=' + vr.s + (/#EXTINF:/i.test(vt) ? ' media' : ' ' + vt.slice(0, 30)));
        if (vr.s === 200 && /#EXTINF:/i.test(vt)) { out.hls = abs; break; }
      }
    }
  }
  return out;
}

(async () => {
  const ids = process.argv.slice(2);
  const list = ids.length ? ids : ['1058424', '969681', '1101412', '1400940', '1368337', '1291595', '1514026', '1148365', '1423191', '1232569', '1384216', '791523', '1561726', '1657630', '1228834', '1283515', '1294189', '1153576', '1236045', '1712451'];
  let ok = 0;
  for (const id of list) {
    try {
      const r = await probeMovie(id);
      if (r.hls) ok++;
      console.log(id, r.hls ? 'OK ' + r.hls.replace(/[?].*$/, '') : 'FAIL', '| play=' + r.play, '| ' + r.lanes.join(', '));
    } catch (e) { console.log(id, 'ERR', e.message); }
  }
  console.log(ok + '/' + list.length);
})();
