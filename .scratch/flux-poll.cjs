const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const FLUX = 'https://fluxora.sbs';

async function req(url, headers, method, body) {
  const r = await fetch(url, { method: method || 'GET', headers: Object.assign({ 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', Referer: FLUX + '/embed/zenix' }, headers || {}), body, redirect: 'follow' });
  const t = await r.text();
  return { status: r.status, type: r.headers.get('content-type') || '', text: t, url: r.url };
}

(async () => {
  for (const [tag, tmdb, type, s, e] of [
    ['Film', '1101412', 'movie', '', ''],
    ['EP1', '100757', 'tv', '1', '1'],
  ]) {
    const embed = FLUX + '/embed/zenix?tmdb=' + tmdb + '&type=' + type + '&lang=vf' + (type === 'tv' ? `&season=${s}&episode=${e}` : '');
    console.log(`\n===== ${tag} ${embed}`);
    const warm = await req(FLUX + '/api/embed-player/warm?tmdb=' + tmdb + '&type=' + type + '&season=' + (s || 1) + '&episode=' + (e || 1), { Accept: 'application/json' });
    console.log(' warm', warm.status, warm.text.slice(0, 120));
    const page = await req(embed, { Accept: 'text/html' });
    const sid = (page.text.match(/const SID = "([A-Za-z0-9]+)"/) || [])[1];
    console.log(' sid', sid);
    for (const lane of ['s2', 's4', 's1']) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const r = await req(FLUX + '/api/embed-player/play?reader_source=' + lane, { Accept: 'application/json', 'Content-Type': 'application/json' }, 'POST', JSON.stringify({ sid, lang: 'vf', embed_mobile: 0, source: lane }));
        let j = null; try { j = JSON.parse(r.text); } catch (_) {}
        console.log(`  ${lane} #${attempt} ${r.status} ${r.text.slice(0, 180).replace(/\s+/g, ' ')}`);
        if (j && j.ok && j.stream_url) { console.log('  STREAM', j.stream_url); break; }
        if (!(r.status === 202 || (j && j.error === 'warming'))) break;
        await new Promise(res => setTimeout(res, 1000));
      }
    }
  }
})();
