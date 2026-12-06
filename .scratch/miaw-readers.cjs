const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
const VIDZY_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:129.0) Gecko/20100101 Firefox/129.0';

async function text(url, headers) {
  const r = await fetch(url, { headers, redirect: 'follow' });
  return { status: r.status, url: r.url, text: await r.text() };
}

async function moviez(id) {
  const pageUrl = 'https://api.moviez.ac/' + id + '?lang=vf';
  const page = await text(pageUrl, { 'User-Agent': UA, 'Referer': 'https://miaw.tv/', 'Accept': 'text/html' });
  const m = page.text.match(/window\.P2\s*=\s*(\{[\s\S]*?\})\s*;/);
  console.log('moviez page', page.status, 'P2', !!m);
  if (!m) return;
  let cfg;
  try { cfg = JSON.parse(m[1]); } catch (e) { console.log('P2 parse fail'); return; }
  console.log('P2', JSON.stringify(cfg).slice(0, 200));
  if (!cfg.t) return;
  const r = await fetch('https://api.moviez.ac/api/v2/stream', {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'Accept': 'application/json', 'Referer': pageUrl, 'Origin': 'https://api.moviez.ac' },
    body: JSON.stringify({ t: cfg.t })
  });
  const j = await r.json();
  console.log('moviez stream', r.status, String(j.hls || '').slice(0, 120));
  if (!j.hls) return;
  const master = await text(j.hls, { 'User-Agent': UA, 'Referer': 'https://api.moviez.ac/', 'Accept': '*/*' });
  console.log('moviez master', master.status, master.text.slice(0, 300).replace(/\n/g, ' | '));
}

async function vidzy(id, type) {
  const pageUrl = type === 'movie'
    ? 'https://vidzy.org/movie/' + id + '/vf'
    : 'https://vidzy.org/serie/' + id + '/1/1/vf';
  const page = await text(pageUrl, { 'User-Agent': VIDZY_UA, 'Referer': 'https://vidzy.org/', 'Accept': 'text/html', 'Accept-Encoding': 'identity' });
  const embed = (page.text.match(/(?:src|data-src)="(https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html)"/i) || [])[1];
  console.log('vidzy page', page.status, 'embed', embed);
  if (!embed) return;
  const emb = await text(embed, { 'User-Agent': VIDZY_UA, 'Referer': 'https://vidzy.org/', 'Accept': '*/*', 'Accept-Encoding': 'identity' });
  const src = (emb.text.match(/sources:\s*\[\{\s*src:\s*"([^"]+)"/i) || [])[1];
  console.log('vidzy src', String(src || '').slice(0, 120));
  if (!src) return;
  const master = await text(src, { 'User-Agent': VIDZY_UA, 'Referer': embed, 'Accept': '*/*', 'Accept-Encoding': 'identity' });
  console.log('vidzy master', master.status, master.text.slice(0, 260).replace(/\n/g, ' | '));
}

async function uqload() {
  const r = await fetch('https://miaw.tv/api/uqload/hd/0l1o9sbyu6je.m3u8', {
    headers: { 'User-Agent': UA, 'Referer': 'https://miaw.tv/' }, redirect: 'follow'
  });
  const t = await r.text();
  console.log('uqload', r.status, r.url.slice(0, 120), t.slice(0, 240).replace(/\n/g, ' | '));
}

(async () => {
  await moviez(1368337);
  await vidzy(1368337, 'movie');
  await vidzy(30984, 'tv');
  await uqload();
})().catch(e => { console.error(e); process.exit(1); });
