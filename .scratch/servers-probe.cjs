#!/usr/bin/env node
/* Probes every cineregal reader for one title and shows what each returns. */
const https = require('node:https');
const SITE = 'https://cineregal.onl';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';

function req(url, headers) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const r = https.request(u, { headers: Object.assign({ 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9' }, headers) }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8'), url }));
    });
    r.on('error', reject);
    r.setTimeout(20000, () => r.destroy(new Error('timeout')));
    r.end();
  });
}

(async () => {
  const id = process.argv[2] || '1400940';
  const type = process.argv[3] || 'movie';
  const s = process.argv[4] || 1, e = process.argv[5] || 1;
  const tmdbUrl = SITE + '/api/tmdb/' + type + '/' + id + '?language=fr-FR&append_to_response=external_ids';
  const tj = await req(tmdbUrl, { Accept: 'application/json', Referer: SITE + '/' });
  let imdb = '';
  try { imdb = JSON.parse(tj.text).external_ids.imdb_id; } catch (_) {}
  console.log('tmdb status', tj.status, 'imdb', imdb || '(none)');

  const servers = [
    ['vidzy', type === 'tv' ? `https://vidzy.org/serie/${id}/${s}/${e}/vf` : `https://vidzy.org/movie/${id}/vf`, 'movie'],
    ['hd', `https://fluxora.sbs/embed/zenix?tmdb=${id}&type=${type}&lang=vf` + (type === 'tv' ? `&season=${s}&episode=${e}` : ''), 'movie'],
    ['pandora', type === 'tv' ? `https://heiwastream.fr/embed/tv/${id}/s${String(s).padStart(2, '0')}e${String(e).padStart(2, '0')}?lang=vf&autoplay=1` : `https://heiwastream.fr/embed/movie/${id}?lang=vf&autoplay=1`, 'both'],
    ['viper', type === 'tv' ? `https://wwembed.wavewatch.cc/api/v1/streaming/ww-tv-${id}-s${s}-e${e}` : `https://wwembed.wavewatch.cc/api/v1/streaming/ww-movie-${id}`, 'both'],
    ['frembed', type === 'tv' ? `https://frembed.cyou/api/serie.php?id=${id}&sa=${s}&epi=${e}` : `https://frembed.cyou/api/film.php?id=${id}`, 'both'],
    ['vostfr1', type === 'tv' ? `https://cinesrc.st/embed/tv/${id}?s=${s}&e=${e}` : `https://cinesrc.st/embed/movie/${id}`, 'both']
  ];

  for (const [name, url] of servers) {
    try {
      const r = await req(url, { Accept: 'text/html,application/json', Referer: SITE + '/' });
      const body = r.text.replace(/\s+/g, ' ');
      console.log('\n== ' + name + ' -> ' + r.status + ' ' + r.text.length + 'b ' + (r.headers['content-type'] || ''));
      console.log('   ' + body.slice(0, 420));
      const m3u8 = [...new Set((r.text.match(/https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*/g) || []))].slice(0, 3);
      if (m3u8.length) console.log('   m3u8:', m3u8);
      const ifr = [...new Set((r.text.match(/(?:src|file|url)=["']([^"']+)["']/g) || []))].slice(0, 6);
      if (ifr.length) console.log('   attrs:', ifr);
    } catch (err) {
      console.log('\n== ' + name + ' FAILED ' + err.message);
    }
  }
})();
