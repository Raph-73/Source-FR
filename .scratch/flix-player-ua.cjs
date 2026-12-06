const UAS = {
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  exo: 'ExoPlayerLib/2.19.1 (Linux; Android 13)',
  vlc: 'VLC/3.0.20 LibVLC/3.0.20',
  lavf: 'Lavf/60.16.100'
};
const origin = 'https://cdn80.zen-blk.store/movies/Bury-the-Devil-2026.mp4';

async function sign(ua) {
  const h = { 'User-Agent': ua, Referer: 'https://stream-flix.lol/', Accept: '*/*', 'Accept-Encoding': 'identity' };
  const a = await fetch(origin, { headers: h, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  const b = await fetch(a.headers.get('location'), { headers: h, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  return b.headers.get('location');
}

(async () => {
  for (const [name, ua] of Object.entries(UAS)) {
    try {
      const signed = await sign(ua);
      // case 1: signed, same UA + referer
      for (const h of [
        { 'User-Agent': ua, Referer: 'https://stream-flix.lol/', Range: 'bytes=0-2047' },
        { 'User-Agent': ua, Range: 'bytes=0-2047' }
      ]) {
        const r = await fetch(signed, { headers: h, redirect: 'manual', signal: AbortSignal.timeout(30000) });
        const b = Buffer.from(await r.arrayBuffer());
        console.log(name, h.Referer ? 'signed+ref' : 'signed-no-ref', r.status, b.length, [...b.slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(' '));
      }
    } catch (e) {
      console.log(name, 'ERR', e.message);
    }
  }
  // plain origin followed automatically, Exo with referer
  try {
    const r = await fetch(origin, { headers: { 'User-Agent': UAS.exo, Referer: 'https://stream-flix.lol/', Range: 'bytes=0-2047', 'Accept-Encoding': 'identity' }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    const b = Buffer.from(await r.arrayBuffer());
    console.log('origin-follow exo', r.status, b.length, r.headers.get('content-type'), r.url.replace(/ff=[^&]+/, 'ff=...'), [...b.slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(' '));
  } catch (e) {
    console.log('origin-follow exo ERR', e.message);
  }
})();
