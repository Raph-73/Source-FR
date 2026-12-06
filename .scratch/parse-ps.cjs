const fs = require('fs');
const path = require('path');
const h = fs.readFileSync(path.join(process.env.TEMP, 'ps-serie.html'), 'utf8');

// JSON-LD
const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
let m;
while ((m = re.exec(h))) {
  try {
    const j = JSON.parse(m[1]);
    if (j['@type'] === 'ComicSeries') {
      console.log('LD title', j.name, 'genres', j.genre, 'author', j.author, 'rating', j.aggregateRating, 'hasPart', (j.hasPart || []).length, 'image', j.image);
    }
  } catch (e) { console.log('ld fail', e.message); }
}

const start = h.indexOf('\\"manga\\":{');
const c = h.indexOf('\\"chapters\\":[', start);
const end = h.indexOf('],\\"_count\\"', c);
console.log('start', start, 'chapters', c, 'end', end);
const slice = h.slice(c, end);
const objRe = /\{[^{}]*\}/g;
const chapters = [];
let o;
while ((o = objRe.exec(slice))) {
  const s = o[0];
  const id = (s.match(/\\"id\\":\\"([^"\\]+)\\"/) || [])[1];
  const number = (s.match(/\\"number\\":(\d+)/) || [])[1];
  if (!id || number == null) continue;
  const title = (s.match(/\\"title\\":(null|\\"(.*?)\\")/) || []);
  const premium = (s.match(/\\"isPremium\\":(true|false)/) || [])[1];
  const until = (s.match(/\\"premiumUntil\\":(null|\\"([^"\\]*)\\")/) || []);
  const volume = (s.match(/\\"isVolume\\":(true|false)/) || [])[1];
  let untilValue = until[1] === 'null' ? null : until[2];
  if (untilValue) untilValue = untilValue.replace(/^\$D/, '');
  chapters.push({ id, number: Number(number), title: title[1] === 'null' ? '' : title[2], premium: premium === 'true', until: untilValue, volume: volume === 'true' });
}
console.log('parsed', chapters.length, 'first', chapters[0], 'last', chapters[chapters.length - 1]);
const now = Date.now();
const locked = chapters.filter(ch => ch.premium && (!ch.until || Date.parse(ch.until) > now));
const free = chapters.filter(ch => !locked.includes(ch));
console.log('locked', locked.length, 'free', free.length);
console.log('locked sample', locked.slice(0, 3));
console.log('free max', free.map(c => c.number).sort((a, b) => b - a).slice(0, 5));
console.log('volume count', chapters.filter(c => c.volume).length);
