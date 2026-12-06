const https = require('https');

const ids = process.argv.slice(2).map(Number);

function post(body) {
  return new Promise((resolve, reject) => {
    const req = https.request('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    }, (res) => {
      let t = '';
      res.on('data', (d) => { t += d; });
      res.on('end', () => { try { resolve(JSON.parse(t)); } catch (e) { reject(new Error('bad json ' + t.slice(0, 200))); } });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function queryFor(mal) {
  return '{Media(idMal:' + Number(mal) + ',type:ANIME){idMal episodes format nextAiringEpisode{episode} relations{edges{relationType node{idMal format episodes nextAiringEpisode{episode}}}}}}';
}

(async () => {
  for (const mal of ids) {
    try {
      const r = await post(JSON.stringify({ query: queryFor(mal) }));
      const m = r.data && r.data.Media;
      if (!m) { console.log(mal, 'no media', JSON.stringify(r.errors || r).slice(0, 200)); continue; }
      const edges = (m.relations.edges || []).filter((e) => e.relationType === 'SEQUEL' || e.relationType === 'PREQUEL');
      console.log('MAL', mal, 'episodes', m.episodes, 'format', m.format, 'next', m.nextAiringEpisode && m.nextAiringEpisode.episode);
      for (const e of edges) {
        const n = e.node || {};
        console.log('   ', e.relationType.padEnd(8), n.idMal, n.format, 'eps', n.episodes, 'next', n.nextAiringEpisode && n.nextAiringEpisode.episode);
      }
    } catch (e) {
      console.log(mal, 'ERR', e.message);
    }
  }
})();
