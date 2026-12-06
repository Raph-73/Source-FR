/* SportStream — site public */
'use strict';
const { escapeHtml: esc, safeUrl, safeColor, readableColor, api } = SS;
const $ = id => document.getElementById(id);

/* ── Détection bloqueur de pub ── */
(function detectAdBlock() {
  function showOverlay() {
    const o = document.getElementById('adblock-overlay');
    if (o) o.style.display = 'flex';
  }

  function cssBaitBlocked() {
    // Crée un faux élément publicitaire visible et vérifie s'il est masqué
    const d = document.createElement('div');
    d.className = 'adsbox adsbygoogle ad ads ad-banner ad-slot sponsor';
    d.innerHTML = '&nbsp;';
    d.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:300px;height:250px;pointer-events:none;z-index:-100;';
    document.body.appendChild(d);
    return new Promise(resolve => {
      setTimeout(() => {
        const s = window.getComputedStyle(d);
        const blocked = d.offsetHeight === 0 || d.offsetWidth === 0 ||
          s.display === 'none' || s.visibility === 'hidden';
        d.remove();
        resolve(blocked);
      }, 200);
    });
  }

  async function run() {
    if (await cssBaitBlocked()) showOverlay();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();

/* ═══════════════ ÉTAT ═══════════════ */
let channels = [], streams = [], programs = [], categories = [];
let sportFilter = 'all';     // filtre catégorie (boutons du haut)
let channelFilter = null;    // filtre chaîne (barre de chaînes), id en texte
let searchQuery = '';        // filtre recherche texte
let lastDataJson = '';

async function loadAll() {
  let data;
  try { data = await api('/public'); }
  catch (e) { if (!channels.length) $('channels-grid').innerHTML = `<p class="grid-empty">${esc(e.message)}</p>`; return; }
  const json = JSON.stringify(data);
  if (json === lastDataJson) { updateHero(); return; }   // rien n'a changé
  lastDataJson = json;
  ({ channels, streams, programs, categories } = data);
  if (sportFilter !== 'all' && !categories.some(c => c.name === sportFilter)) sportFilter = 'all';
  if (channelFilter && !channels.some(c => String(c.id) === channelFilter)) channelFilter = null;
  renderFilters();
  renderChannelStrip();
  renderGrid();
  renderFavs();
  renderTonightSection();
  updateLiveCount();
  updateHero();
  loadResults();
  updateSEO();
}
// Rafraîchit les données toutes les 30 s (et quand on revient sur l'onglet)
setInterval(() => { if (!document.hidden) loadAll(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadAll(); });

const channelByName = name => channels.find(c => c.name === name);

/* ═══════════════ FILTRES SPORT ═══════════════ */
function renderFilters() {
  const html = [{ name: 'all', label: 'Tout' }, ...SS.sortCategories(categories)]
    .map(c => `<button class="filter-btn${sportFilter === c.name ? ' active' : ''}" data-sport="${esc(c.name)}" aria-pressed="${sportFilter === c.name}">${esc(c.label || c.name)}</button>`)
    .join('');
  $('nav-filters').innerHTML = html;
  $('nav-filters-mobile').innerHTML = html;
}
function onFilterClick(e) {
  const btn = e.target.closest('.filter-btn'); if (!btn) return;
  sportFilter = btn.dataset.sport;
  channelFilter = null;
  searchQuery = ''; const si = $('search-input'); if (si) si.value = '';
  renderFilters(); renderChannelStrip(); renderGrid();
}
$('nav-filters').addEventListener('click', onFilterClick);
$('nav-filters-mobile').addEventListener('click', onFilterClick);

/* ═══════════════ LOGOS ═══════════════ */
function logoHtml(c, size) {
  const logo = safeUrl(c.logo);
  const color = readableColor(c.color);
  return logo
    ? `<img src="${esc(logo)}" alt="" referrerpolicy="no-referrer" data-fallback="${esc(c.name.charAt(0))}" data-color="${color}">`
    : `<span class="card-logo-fallback" style="color:${color};font-size:${size}px">${esc(c.name.charAt(0))}</span>`;
}
function bindLogoFallbacks(root) {
  root.querySelectorAll('img[data-fallback]').forEach(img => img.addEventListener('error', () => {
    const span = document.createElement('span');
    span.className = 'card-logo-fallback';
    span.style.color = img.dataset.color;
    span.textContent = img.dataset.fallback;
    img.replaceWith(span);
  }, { once: true }));
}

/* ═══════════════ BARRE DE CHAÎNES ═══════════════ */
function renderChannelStrip() {
  const strip = $('channel-strip');
  strip.innerHTML = `<button class="channel-pill" data-ch="" aria-pressed="${!channelFilter}">
      <div class="pill-thumb" style="background:#1c2030"><span aria-hidden="true">📡</span></div>
      <div class="pill-name">Toutes</div></button>` +
    SS.sortChannels(channels).map(c => `
    <button class="channel-pill" data-ch="${esc(c.id)}" aria-pressed="${channelFilter === String(c.id)}" title="${esc(c.name)}">
      <div class="pill-thumb" style="background:${safeColor(c.color)}22">${logoHtml(c, 13)}</div>
      <div class="pill-name">${esc(c.name)}</div>
    </button>`).join('');
  bindLogoFallbacks(strip);
}
$('channel-strip').addEventListener('click', e => {
  const pill = e.target.closest('.channel-pill'); if (!pill) return;
  channelFilter = pill.dataset.ch || null;
  if (channelFilter) sportFilter = 'all';
  renderFilters(); renderChannelStrip(); renderGrid();
  if (channelFilter) $('channels-anchor').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/* ═══════════════ COMPTEUR DE VIEWERS (faux pour le public, sauf si le vrai est plus haut) ═══════════════ */
const _fakeBase = {};
function fakeViewers(chId) {
  if (!_fakeBase[chId]) _fakeBase[chId] = 12 + ((chId * 17 + 7) % 74); // base stable par chaîne (12–85)
  return Math.max(8, _fakeBase[chId] + Math.round(Math.sin(Date.now() / 9000 + chId * 1.7) * 4));
}
let _realViewers = {};   // nom de chaîne -> spectateurs réels, compté par le serveur
function refreshViewerBadges() {
  const els = [...document.querySelectorAll('.viewer-count[data-ch]')];
  let top = null, topN = 0;   // la chaîne qui a le plus de vrais spectateurs
  els.forEach(el => { const n = _realViewers[el.dataset.name] || 0; if (n > topN) { topN = n; top = el; } });
  els.forEach(el => {
    const fake = fakeViewers(Number(el.dataset.ch)), real = _realViewers[el.dataset.name] || 0;
    const hot = real > fake && el === top;
    el.textContent = (hot ? '🔥 ' : '') + Math.max(real, fake);
    el.parentElement.classList.toggle('hot', hot);
  });
}
async function loadRealViewers() {
  try { _realViewers = await api('/viewers'); } catch (e) {}
  refreshViewerBadges();
}
setInterval(refreshViewerBadges, 5000);
setInterval(loadRealViewers, 20000);
loadRealViewers();

/* Ping viewer réel (pour l'admin) */
let _vid = null, _pingTimer = null, _pingChannel = null;
function _getVid() {
  if (!_vid) try {
    _vid = sessionStorage.getItem('ss_vid');
    if (!_vid) { _vid = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); sessionStorage.setItem('ss_vid', _vid); }
  } catch (e) { _vid = Math.random().toString(36).slice(2); }
  return _vid;
}
function _startPing(channelName) {
  _stopPing();
  _pingChannel = channelName;
  const doPing = () => { if (_pingChannel) api('/viewer/ping', { method: 'POST', body: { channel: _pingChannel, vid: _getVid() } }).catch(() => {}); };
  doPing();
  _pingTimer = setInterval(doPing, 30000);
}
function _stopPing() {
  if (_pingTimer) { clearInterval(_pingTimer); _pingTimer = null; }
  _pingChannel = null;
}

/* ═══════════════ GRILLE ═══════════════ */
/* ─── Favoris ─── */
function loadFavs() { try { return JSON.parse(localStorage.getItem('ss_favs') || '[]'); } catch (e) { return []; } }
function saveFavs(ids) { try { localStorage.setItem('ss_favs', JSON.stringify(ids)); } catch (e) {} }
function toggleFav(id) {
  let favs = loadFavs();
  if (favs.includes(id)) favs = favs.filter(f => f !== id); else favs = [...favs, id];
  saveFavs(favs);
  document.querySelectorAll(`.card-fav-btn[data-fav="${id}"]`).forEach(b => {
    b.classList.toggle('active', favs.includes(id));
    b.title = favs.includes(id) ? 'Retirer des favoris' : 'Ajouter aux favoris';
  });
  renderFavs();
}
function channelCardHtml(c, { showViewer = true } = {}) {
  const favIds = loadFavs();
  const accent = readableColor(c.color);
  const liveStream = streams.find(s => s.live && s.channel === c.name);
  const hasUrl = !!c.has_url;
  const isFav = favIds.includes(String(c.id));
  const extraAttrs = hasUrl ? ` role="button" tabindex="0" aria-label="Regarder ${esc(c.name)}${liveStream ? ' (en direct)' : ''}"` : '';
  return `
  <div class="channel-card${hasUrl ? ' clickable' : ' off'}" data-id="${esc(c.id)}" style="--ch-accent:${accent}"${extraAttrs}>
    <div class="card-thumb">
      <div class="card-logo-wrap">${logoHtml(c, 32)}</div>
      <div class="card-overlay"></div>
      ${liveStream ? '<div class="card-live-tag"><div class="card-live-dot"></div>LIVE</div>' : ''}
      ${showViewer && hasUrl ? `<div class="card-viewers-badge"><span class="vdot"></span><span class="viewer-count" data-ch="${esc(c.id)}" data-name="${esc(c.name)}">${fakeViewers(c.id)}</span></div>` : ''}
      <button class="card-fav-btn${isFav ? ' active' : ''}" data-fav="${esc(c.id)}" title="${isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}" aria-label="Favoris">★</button>
    </div>
    <div class="card-body">
      <div class="card-channel-name">${esc(c.name)}</div>
      <div class="card-sub">${esc(liveStream ? liveStream.title : (c.category || 'Sport'))}</div>
      ${hasUrl ? '<div class="card-watch">▶ Regarder</div>' : '<div class="card-off">Hors antenne</div>'}
    </div>
  </div>`;
}
function renderFavs() {
  const favIds = loadFavs();
  const sec = $('favs-section'); if (!sec) return;
  const favChs = channels.filter(c => favIds.includes(String(c.id)));
  sec.hidden = !favChs.length;
  if (!favChs.length) return;
  $('favs-count').textContent = favChs.length + ' chaîne' + (favChs.length > 1 ? 's' : '');
  const grid = $('favs-grid');
  grid.innerHTML = favChs.map(c => channelCardHtml(c)).join('');
  refreshViewerBadges();
  bindLogoFallbacks(grid);
}
function bindCardGridClicks(grid) {
  grid.addEventListener('click', e => {
    const fav = e.target.closest('.card-fav-btn');
    if (fav) { e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    const card = e.target.closest('.channel-card.clickable'); if (!card) return;
    const c = channels.find(x => String(x.id) === card.dataset.id); if (!c) return;
    const liveStream = streams.find(s => s.live && s.channel === c.name);
    openPlayerByChannel(c, c.name, liveStream ? liveStream.title : (c.category || 'Sport'), card);
  });
}
bindCardGridClicks($('channels-grid'));
bindCardGridClicks($('favs-grid'));

function renderGrid() {
  const grid = $('channels-grid');
  let list = SS.sortChannels(channels);
  if (channelFilter) list = list.filter(c => String(c.id) === channelFilter);
  else if (sportFilter !== 'all') list = list.filter(c => (c.category || '').toLowerCase() === sportFilter.toLowerCase());
  if (searchQuery) list = list.filter(c => c.name.toLowerCase().includes(searchQuery));

  $('channels-count').textContent = list.length + ' chaîne' + (list.length > 1 ? 's' : '');
  if (!list.length) {
    grid.innerHTML = '<p class="grid-empty">Aucune chaîne pour ce filtre. <button id="reset-filters">Tout afficher</button></p>';
    $('reset-filters').addEventListener('click', () => { sportFilter = 'all'; channelFilter = null; searchQuery = ''; const si = $('search-input'); if (si) si.value = ''; renderFilters(); renderChannelStrip(); renderGrid(); });
    return;
  }
  grid.innerHTML = list.map(c => channelCardHtml(c)).join('');
  refreshViewerBadges();
  fillRailsSoon();
  bindLogoFallbacks(grid);
}

/* Search input */
const _searchInput = $('search-input');
if (_searchInput) _searchInput.addEventListener('input', e => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderGrid();
});

/* Pubs latérales : autant de 160x600 que la hauteur de la page en permet, de chaque côté */
function fillRails() {
  const main = document.querySelector('main'); if (!main) return;
  const bas = main.getBoundingClientRect().bottom + scrollY;
  const n = Math.max(1, Math.min(8, Math.floor((bas - 96 + 48) / 648)));
  document.querySelectorAll('.rail-ad').forEach(rail => {
    while (rail.children.length < n) {
      const f = document.createElement('iframe');
      f.src = '/ad-sky.html'; f.title = 'Publicité'; f.loading = 'lazy'; f.scrolling = 'no';
      rail.appendChild(f);
    }
    while (rail.children.length > n) rail.lastChild.remove();
  });
}
let _railsTimer = null;
function fillRailsSoon() { clearTimeout(_railsTimer); _railsTimer = setTimeout(fillRails, 300); }
addEventListener('resize', fillRailsSoon);
addEventListener('load', fillRails);

function updateLiveCount() { $('live-count').textContent = streams.filter(s => s.live).length; }

/* ═══════════════ HERO / CARROUSEL ═══════════════ */
const EMOJI = { Football:'⚽', Rugby:'🏉', Tennis:'🎾', Basket:'🏀', Moto:'🏍️', Formule:'🏎️', Cyclisme:'🚴', Boxe:'🥊' };
const sportEmoji = cat => Object.entries(EMOJI).find(([k]) => (cat || '').includes(k))?.[1] || '🏆';

/* Images hero selon l'événement (Unsplash) */
const HERO_IMGS = [
  { match: ['formule', 'f1', 'grand prix', 'gp ', 'motorsport'],
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1600&q=80' },
  { match: ['champions league', 'champions', 'ligue des champions', 'real madrid', 'liverpool',
            'manchester city', 'man city', 'barcelona', 'barça', 'juventus', 'inter milan',
            'benfica', 'borussia', 'arsenal', 'atletico', 'bayern'],
    url: 'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?auto=format&fit=crop&w=1600&q=80' },
  { match: ['psg', 'paris saint', 'reims', 'marseille', 'lyon', 'lens', 'monaco', 'rennes',
            'brest', 'toulouse', 'auxerre', 'strasbourg', 'nantes', 'bordeaux', 'lille', 'nice',
            'ligue 1', 'paris fc'],
    url: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1600&q=80' },
  { match: ['rugby'],
    url: 'https://images.unsplash.com/photo-1552667466-07770ae110d0?auto=format&fit=crop&w=1600&q=80' },
  { match: ['tennis', 'roland'],
    url: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1600&q=80' },
  { match: ['basket', 'basketball', 'nba'],
    url: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1600&q=80' },
  { match: ['football', 'soccer', 'foot', 'bein sport', 'canal + sport'],
    url: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1600&q=80' },
];
const HERO_GRADIENT = 'linear-gradient(90deg,rgba(10,12,16,.92) 0%,rgba(10,12,16,.55) 55%,rgba(10,12,16,.78) 100%)';
const HERO_DEFAULT_URL = 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1600&q=80';

function heroImageFor(label, cat, channel) {
  const hay = [label, cat, channel].join(' ').toLowerCase();
  for (const e of HERO_IMGS) {
    if (e.match.some(k => hay.includes(k))) return e.url;
  }
  return HERO_DEFAULT_URL;
}

/* Priorité : F1 → Champions League → Ligue 1 → reste */
function eventPriority(title, sport, channel) {
  const t = (title || '').toLowerCase(), s = (sport || '').toLowerCase(), c = (channel || '').toLowerCase();
  if (s.includes('formule') || s.includes('motorsport') || t.includes('f1') || t.includes('grand prix') || t.includes('gp ')) return 0;
  if (t.includes('champions') || t.includes('ligue des champions') || t.includes('champion')) return 1;
  if (s === 'football' && (t.includes('psg') || t.includes('lyon') || t.includes('marseille') || t.includes('monaco') || t.includes('lens') || t.includes('lille') || t.includes('nice') || t.includes('rennes') || t.includes('brest') || t.includes('toulouse') || t.includes('auxerre') || t.includes('strasbourg') || t.includes('reims') || t.includes('nantes') || t.includes('bordeaux') || c.includes('l1 +') || c.includes('canal + sport') || c.includes('bein sport'))) return 2;
  if (s === 'football' || s === 'soccer') return 3;
  return 4;
}

let heroItems = [], heroIdx = 0, heroTimer = null, heroPaused = false;

function buildHeroItems() {
  const now = new Date();
  const items = [];
  streams.filter(s => s.live && s.channel).forEach(s => {
    const ch = channelByName(s.channel);
    const cat = s.sport || ch?.category || 'Sport';
    items.push({ live: true, tag: 'En direct', label: s.title || s.channel,
      sub: [s.channel, cat].filter(Boolean).join(' · '), channel: s.channel, cat,
      hasUrl: !!(ch?.has_url), channelId: ch?.id || null, sort: 0 });
  });
  programs.forEach(p => {
    const { start, end } = SS.programRange(p);
    if (!start || now >= end) return;
    const isLive = now >= start, diff = start - now;
    if (!isLive && diff > 72 * 3600000) return;
    const ch = channelByName(p.channel);
    const cat = p.sport || ch?.category || 'Sport';
    let when;
    if (isLive) when = 'En direct';
    else if (diff < 3600000) when = 'Dans ' + Math.max(1, Math.round(diff / 60000)) + ' min';
    else {
      const dayDiff = Math.round(diff / 86400000);
      const dayLabel = dayDiff <= 0 ? 'Aujourd\'hui' : dayDiff === 1 ? 'Demain' : p.date.slice(8,10) + '/' + p.date.slice(5,7);
      when = dayLabel + ' ' + p.start;
    }
    const prio = eventPriority(p.title, p.sport, p.channel);
    items.push({ live: isLive, tag: when, label: p.title,
      sub: [p.channel, cat, p.start + (p.end ? '–' + p.end : '')].filter(Boolean).join(' · '),
      channel: p.channel, cat, hasUrl: !!(ch?.has_url), channelId: ch?.id || null,
      sort: isLive ? prio : 10 + prio * 100000 + diff / 1000, image_url: p.image_url || '' });
  });
  return items.sort((a, b) => a.sort - b.sort);
}

function updateHero() {
  heroItems = buildHeroItems();
  if (heroIdx >= heroItems.length) heroIdx = 0;
  showHeroSlide(false);
  restartHeroTimer();
}

let _heroBgCache = "";
function showHeroSlide(animate = true) {
  if (!$('hero-featured')) return;
  const item = heroItems[heroIdx] || { live: false, tag: "A la une", label: "Pas d'evenement programme",
    sub: "Les chaines sont juste en dessous", channel: "", cat: "", url: "" };
  $('hero-tag').classList.toggle('soon', !item.live);
  $('hero-tag-text').textContent = item.tag;
  $('hero-title').textContent    = item.label;
  $('hero-sub').textContent      = item.sub;
  $('hero-channel').textContent  = item.channel || '';
  $('hero-emoji').textContent    = item.cat ? sportEmoji(item.cat) : '⚽';
  $('hero-watch-btn').hidden     = !item.hasUrl;
  $('hero-watch-txt').textContent = item.channel ? 'Regarder ' + item.channel + ' maintenant' : 'Regarder maintenant';
  $('hero-featured').classList.toggle('clickable', !!item.hasUrl);

  // Image de fond dynamique selon l'événement (custom prioritaire)
  const imgUrl = item.image_url || heroImageFor(item.label, item.cat, item.channel);
  if (imgUrl !== _heroBgCache) {
    _heroBgCache = imgUrl;
    const bg = document.querySelector('.hero-bg');
    if (bg) {
      bg.style.backgroundImage = `${HERO_GRADIENT}, url('${imgUrl}')`;
      bg.style.backgroundSize = 'cover';
      bg.style.backgroundPosition = 'center';
      bg.style.backgroundRepeat = 'no-repeat';
    }
    // Précharge la prochaine image
    if (heroItems.length > 1) {
      const next = heroItems[(heroIdx + 1) % heroItems.length];
      new Image().src = heroImageFor(next.label, next.cat, next.channel);
    }
  }

  if (animate) { const c = $('hero-content'); c.style.animation = 'none'; void c.offsetHeight; c.style.animation = ''; }
  $('hero-dots').innerHTML = heroItems.length > 1
    ? heroItems.map((it, i) => `<button class="hero-dot" data-i="${i}" aria-label="${esc(it.label)}" aria-current="${i === heroIdx}"></button>`).join('')
    : '';
}

function restartHeroTimer() {
  clearInterval(heroTimer);
  if (heroItems.length > 1 && !heroPaused)
    heroTimer = setInterval(() => { heroIdx = (heroIdx + 1) % heroItems.length; showHeroSlide(); }, 6000);
}

if ($('hero-dots')) $('hero-dots').addEventListener('click', e => {
  e.stopPropagation();
  const dot = e.target.closest('.hero-dot'); if (!dot) return;
  heroIdx = +dot.dataset.i;
  showHeroSlide(); restartHeroTimer();
});
const pauseHero  = () => { heroPaused = true; clearInterval(heroTimer); };
const resumeHero = () => { heroPaused = false; restartHeroTimer(); };
if ($('hero-featured')) {
  $('hero-featured').addEventListener('mouseenter', pauseHero);
  $('hero-featured').addEventListener('mouseleave', resumeHero);
  $('hero-featured').addEventListener('focusin', pauseHero);
  $('hero-featured').addEventListener('focusout', resumeHero);
}

async function playHero(opener) {
  const item = heroItems[heroIdx];
  if (!item || !item.hasUrl || !item.channelId) return;
  const ch = channelByName(item.channel);
  if (ch) openPlayerByChannel(ch, item.label, item.sub, opener);
}
if ($('hero-featured')) $('hero-featured').addEventListener('click', e => { if (!e.target.closest('button')) playHero($('hero-watch-btn')); });
if ($('hero-watch-btn')) $('hero-watch-btn').addEventListener('click', e => { e.stopPropagation(); playHero(e.currentTarget); });

/* ═══════════════ LECTEUR ═══════════════ */
/* Sources valides (1 à 3) — obsolète pour les URLs directes, garde pour compat éventuelle */
function sourcesOf(o) { return o ? [o.url, o.url2, o.url3].map(safeUrl).filter(Boolean) : []; }

/* Récupère les URLs de flux depuis le serveur via un token HMAC signé */
async function fetchStreamUrls(channelId) {
  try {
    var tr = await fetch('/api/stream-token/' + channelId);
    if (!tr.ok) return [];
    var t = (await tr.json()).t;
    var sr = await fetch('/api/stream/' + channelId + '?t=' + encodeURIComponent(t));
    if (!sr.ok) return [];
    var d = await sr.json();
    return Array.isArray(d.urls) ? d.urls.filter(Boolean) : [];
  } catch (e) { return []; }
}

/* Ouvre le lecteur en chargeant d'abord les URLs depuis le serveur */
async function openPlayerByChannel(ch, title, sub, opener) {
  if (!ch || !ch.has_url) return;
  var urls = await fetchStreamUrls(ch.id);
  if (!urls.length) return;
  window.openPlayer(urls, ch.name, ch.category || 'Sport', opener, ch.name);
}
let hls = null, lastOpener = null, currentUrl = '', currentSources = [];
const video = $('modal-video');

function setLive(isLive) { $('modal-live-tag').hidden = !isLive; $('ctrl-live-badge').hidden = !isLive; }
function showError(title, detail) {
  $('modal-loading').hidden = true;
  $('modal-error-title').textContent = title;
  $('modal-error-detail').textContent = detail || '';
  $('modal-error').hidden = false;
}

let activeSourceIndex = 0;
function renderSources(active) {
  activeSourceIndex = active;
  const box = $('src-switch');
  box.hidden = currentSources.length < 2;
  box.innerHTML = currentSources.map((u, i) =>
    `<button type="button" data-i="${i}" aria-pressed="${i === active}">Source ${i + 1}</button>`).join('');
}
$('src-switch').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = Number(b.dataset.i);
  currentUrl = currentSources[i]; renderSources(i); loadStream();
  if (i === 1 || i === 2) {
    const box = document.querySelector('.modal-box');
    if (box && !document.fullscreenElement && !document.webkitFullscreenElement)
      (box.requestFullscreen || box.webkitRequestFullscreen)?.call(box).catch(() => {});
  }
});

function openPlayer(urls, title, sub, opener, channelName) {
  lastOpener = opener || null;
  currentSources = (Array.isArray(urls) ? urls : [urls]).map(safeUrl).filter(Boolean);
  currentUrl = currentSources[0] || '';
  renderSources(0);
  $('modal-title').textContent = title || '';
  $('modal-sub').textContent = sub || '';
  setLive(false);
  $('player-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  $('player-close').focus();
  const box = document.querySelector('.modal-box');
  if (box) (box.requestFullscreen || box.webkitRequestFullscreen)?.call(box).catch(() => {});
  if (channelName) _startPing(channelName); else _stopPing();
  loadStream();
}

/* Mode « navigateur » : toute URL qui n'est pas un fichier vidéo (.m3u8, .mp4…)
   est ouverte comme une page web dans une iframe, avec une barre d'adresse. */
const isHlsUrl   = u => /\.m3u8(\?|#|$)/i.test(u) || /northlive\.lol\/api\/tv_proxy\.php/i.test(u);
const isMediaUrl = u => /\.(mp4|webm|ogv|mov)(\?|#|$)/i.test(u);
const webFrame = $('web-frame');
let webHistory = [];

function showWebToast(msg) {
  var t = document.getElementById('web-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'web-toast';
    t.style.cssText = 'position:fixed;bottom:72px;left:50%;transform:translateX(-50%);background:rgba(20,20,30,.95);color:#e8eaf0;font-size:13px;padding:9px 18px;border-radius:9px;pointer-events:none;z-index:200000;white-space:nowrap;border:1px solid rgba(255,255,255,.15);box-shadow:0 4px 20px rgba(0,0,0,.5);transition:opacity .4s';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(t._hide);
  t._hide = setTimeout(function() { t.style.opacity = '0'; }, 5000);
}

function setWebMode(on) {
  $('video-wrap').classList.toggle('web-mode', on);
  $('web-view').hidden = !on;
  if (!on) { webFrame.src = 'about:blank'; webHistory = []; }
  if (on) setTimeout(function() { showWebToast('💡 Si la mauvaise chaîne s\'affiche, cliquez sur « SERVEUR S » dans le lecteur'); }, 2000);
}
function navigateWeb(url, push = true) {
  const u = safeUrl(url);

  if (!u) {
    showError('Adresse invalide', 'L\'adresse doit commencer par https://');
    return;
  }

  $('modal-error').hidden = true;

  if (push && webHistory[webHistory.length - 1] !== u) {
    webHistory.push(u);
  }

  $('web-url').value = u;
  $('web-open').href = u;
  $('modal-loading').hidden = false;

  webFrame.setAttribute(
    'sandbox',
    'allow-scripts allow-same-origin allow-forms allow-presentation allow-pointer-lock'
  );
  webFrame.src = u;
}

webFrame.addEventListener('load', () => { $('modal-loading').hidden = true; });
$('web-bar').addEventListener('submit', e => {
  e.preventDefault();
  let v = $('web-url').value.trim();
  if (v && !/^[a-z]+:\/\//i.test(v)) v = 'https://' + v;
  if (isHlsUrl(v) || isMediaUrl(v)) { currentUrl = safeUrl(v); loadStream(); }
  else navigateWeb(v);
});
$('web-back').addEventListener('click', () => { if (webHistory.length > 1) { webHistory.pop(); navigateWeb(webHistory[webHistory.length - 1], false); } });
$('web-reload').addEventListener('click', () => navigateWeb(webHistory[webHistory.length - 1] || currentUrl, false));

async function loadStream() {
  const url = currentUrl;
  $('modal-error').hidden = true;
  $('modal-loading').hidden = false;
  if (hls) { hls.destroy(); hls = null; }
  video.removeAttribute('src');
  if (!url) { setWebMode(false); showError('Flux indisponible', 'Aucune URL valide pour cette chaîne.'); return; }

  if (!isHlsUrl(url) && !isMediaUrl(url)) {
    setWebMode(true); navigateWeb(url); return;
  }
  setWebMode(false);
  if (isMediaUrl(url)) { video.src = url; video.play().catch(() => {}); return; }

  if (window.Hls && Hls.isSupported()) {
    hls = new Hls({ maxBufferLength: 30 });
    hls.loadSource(url);
    hls.attachMedia(video);
    hls.on(Hls.Events.MANIFEST_PARSED, () => { video.muted = false; video.play().catch(() => { video.muted = true; video.play().catch(() => {}); }); });
    hls.on(Hls.Events.LEVEL_LOADED, (ev, data) => setLive(!!data.details.live));
    hls.on(Hls.Events.ERROR, (ev, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) { hls.recoverMediaError(); return; }
      showError('Flux indisponible', (data.details || data.type || '') + (data.response?.code ? ' (HTTP ' + data.response.code + ')' : ''));
    });
  } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = url;   // Safari / iOS : HLS natif
    video.addEventListener('loadedmetadata', () => setLive(video.duration === Infinity), { once: true });
    video.muted = false;
    video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
  } else {
    showError('Lecteur non supporté', 'Ton navigateur ne sait pas lire le HLS.');
  }
}
video.addEventListener('playing', () => { $('modal-loading').hidden = true; });
video.addEventListener('waiting', () => { if ($('modal-error').hidden) $('modal-loading').hidden = false; });
video.addEventListener('error', () => { if (!hls && $('player-modal').classList.contains('open')) showError('Flux indisponible', 'Le navigateur n\'a pas pu lire ce flux.'); });
$('player-retry').addEventListener('click', loadStream);

function closePlayer() {
  if (!$('player-modal').classList.contains('open')) return;
  $('player-modal').classList.remove('open');
  video.pause();
  if (hls) { hls.destroy(); hls = null; }
  video.removeAttribute('src'); video.load();
  setWebMode(false);
  _stopPing();
  if (document.fullscreenElement) document.exitFullscreen?.();
  document.body.style.overflow = '';
  if (lastOpener && document.contains(lastOpener)) lastOpener.focus();
}
$('player-close').addEventListener('click', closePlayer);
$('player-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closePlayer(); });

/* Contrôles personnalisés */
(function () {
  const wrap = $('video-wrap');
  let hideTimer = null;
  function showCtrl() {
    wrap.classList.add('ctrl-visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if (!video.paused) wrap.classList.remove('ctrl-visible'); }, 3000);
  }
  function syncPlay() {
    $('icon-pause').style.display = video.paused ? 'none' : '';
    $('icon-play').style.display  = video.paused ? '' : 'none';
    wrap.classList.toggle('paused', video.paused);
  }
  function syncVol() {
    const off = video.muted || video.volume === 0;
    $('icon-vol-on').style.display  = off ? 'none' : '';
    $('icon-vol-off').style.display = off ? '' : 'none';
    $('ctrl-volume').value = off ? 0 : video.volume;
  }
  function syncFs() {
    const full = !!(document.fullscreenElement || document.webkitFullscreenElement || video.webkitDisplayingFullscreen);
    $('icon-fs-enter').style.display = full ? 'none' : '';
    $('icon-fs-exit').style.display  = full ? '' : 'none';
  }
  const togglePlay = () => { video.paused ? video.play().catch(() => {}) : video.pause(); showCtrl(); };

  video.addEventListener('play', syncPlay);
  video.addEventListener('pause', syncPlay);
  video.addEventListener('volumechange', syncVol);
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  video.addEventListener('webkitbeginfullscreen', syncFs);
  video.addEventListener('webkitendfullscreen', syncFs);
  wrap.addEventListener('mousemove', showCtrl);
  wrap.addEventListener('mouseleave', () => { clearTimeout(hideTimer); if (!video.paused) wrap.classList.remove('ctrl-visible'); });
  video.addEventListener('click', togglePlay);
  wrap.addEventListener('touchstart', e => {
    if (e.target.closest('.player-controls')) return;
    wrap.classList.contains('ctrl-visible') ? wrap.classList.remove('ctrl-visible') : showCtrl();
  }, { passive: true });

  $('ctrl-play').addEventListener('click', togglePlay);
  $('ctrl-mute').addEventListener('click', () => {
    if (video.muted || video.volume === 0) { video.muted = false; if (video.volume === 0) video.volume = 1; }
    else video.muted = true;
  });
  $('ctrl-volume').addEventListener('input', e => { video.volume = parseFloat(e.target.value); video.muted = video.volume === 0; });
  $('ctrl-fs').addEventListener('click', () => {
    const box = document.querySelector('.modal-box');
    const inFs = !!(document.fullscreenElement || document.webkitFullscreenElement || video.webkitDisplayingFullscreen);
    if (!inFs) {
      if (box.requestFullscreen) box.requestFullscreen().catch(() => video.webkitEnterFullscreen?.());
      else if (box.webkitRequestFullscreen) box.webkitRequestFullscreen();
      else video.webkitEnterFullscreen?.();
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      else video.webkitExitFullscreen?.();
    }
  });
  document.addEventListener('keydown', e => {
    if (!$('player-modal').classList.contains('open') || e.target.matches('input')) return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'm') $('ctrl-mute').click();
    else if (e.key === 'f') $('ctrl-fs').click();
  });
})();

/* ═══════════════ COMPTES (via le serveur) ═══════════════ */
let currentUser = null, authOpener = null, authBusy = false;

function updateNavUser() {
  const logged = !!currentUser;
  $('nav-login-btn').hidden = logged;
  $('user-badge').hidden = !logged;
  if (logged) {
    $('user-name').textContent = currentUser.prenom;
    $('user-avatar').textContent = currentUser.prenom.charAt(0).toUpperCase();
  }
}
function msg(id, text, type = 'error') { const el = $(id); el.textContent = text; el.className = 'auth-msg ' + type; el.hidden = false; }
function clearMsgs() { $('login-msg').hidden = true; $('reg-msg').hidden = true; }

function openAuth() {
  authOpener = document.activeElement;
  $('auth-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  switchTab('login');
  $('login-email').focus();
}
function closeAuth() {
  if (!$('auth-overlay').classList.contains('open')) return;
  $('auth-overlay').classList.remove('open');
  document.body.style.overflow = '';
  if (authOpener && document.contains(authOpener) && !authOpener.closest('[hidden]')) authOpener.focus();
}
function switchTab(tab) {
  ['login', 'register'].forEach(t => {
    $('tab-' + t).setAttribute('aria-selected', t === tab);
    $('form-' + t).hidden = t !== tab;
  });
  clearMsgs();
}

$('nav-login-btn').addEventListener('click', openAuth);
$('auth-close').addEventListener('click', closeAuth);
$('auth-overlay').addEventListener('click', e => { if (e.target === e.currentTarget) closeAuth(); });
document.querySelectorAll('.auth-tab').forEach(t => t.addEventListener('click', () => {
  switchTab(t.dataset.tab);
  $(t.dataset.tab === 'login' ? 'login-email' : 'reg-prenom').focus();
}));
$('forgot-btn').addEventListener('click', () => msg('login-msg', 'Contacte l\'administrateur du site pour réinitialiser ton mot de passe.'));

async function submitAuth(form, fn) {
  if (authBusy) return;
  authBusy = true;
  const btn = form.querySelector('.auth-submit');
  btn.disabled = true;
  try { await fn(); } finally { authBusy = false; btn.disabled = false; }
}

$('form-login').addEventListener('submit', e => {
  e.preventDefault();
  submitAuth(e.currentTarget, async () => {
    const email = $('login-email').value.trim(), password = $('login-pass').value;
    if (!email || !password) return msg('login-msg', 'Remplis tous les champs.');
    try {
      const { user } = await api('/auth/login', { method: 'POST', body: { email, password, remember: $('remember-me').checked } });
      currentUser = user; SS.user = user; updateNavUser();
      if (user.no_ads) {
        document.querySelectorAll('.rail-ad, #top-ad-frame').forEach(function(el) { el.style.setProperty('display', 'none', 'important'); });
      }
      $('login-pass').value = '';
      msg('login-msg', '✓ Connexion réussie — bienvenue ' + user.prenom + ' !', 'success');
      setTimeout(closeAuth, 900);
    } catch (err) { $('login-pass').value = ''; msg('login-msg', err.message); }
  });
});

$('form-register').addEventListener('submit', e => {
  e.preventDefault();
  submitAuth(e.currentTarget, async () => {
    const prenom = $('reg-prenom').value.trim(), email = $('reg-email').value.trim();
    const password = $('reg-pass').value, pass2 = $('reg-pass2').value;
    if (!prenom || !email || !password || !pass2) return msg('reg-msg', 'Remplis tous les champs.');
    if (password !== pass2) return msg('reg-msg', 'Les mots de passe sont différents.');
    if (!$('reg-cgu').checked) return msg('reg-msg', 'Accepte les conditions pour continuer.');
    try {
      const { user } = await api('/auth/register', { method: 'POST', body: { prenom, email, password, cgu: true } });
      currentUser = user; SS.user = user; updateNavUser();
      $('reg-pass').value = ''; $('reg-pass2').value = '';
      msg('reg-msg', '✓ Compte créé — bienvenue ' + user.prenom + ' !', 'success');
      setTimeout(closeAuth, 900);
    } catch (err) { msg('reg-msg', err.message); }
  });
});

$('logout-btn').addEventListener('click', async () => {
  try { await api('/auth/logout', { method: 'POST' }); } catch (e) {}
  currentUser = null; SS.user = null; updateNavUser();
  $('nav-login-btn').focus();
});

document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePlayer(); closeAuth(); } });

/* ═══════════════ RÉSULTATS ═══════════════ */
const SPORT_EMOJI = { Football:'⚽', Rugby:'🏉', Tennis:'🎾', Basket:'🏀', Moto:'🏍️', Formule:'🏎️' };
function sportIcon(s) { return Object.entries(SPORT_EMOJI).find(([k]) => (s||'').includes(k))?.[1] || '🏆'; }

async function loadResults() {
  try {
    const rows = await api('/results');
    const sec = $('results-section');
    sec.hidden = !rows.length;
    if (!rows.length) return;
    $('results-grid').innerHTML = rows.slice(0, 12).map(p => `
      <div class="result-card">
        <div class="result-time">${esc(p.start)}</div>
        <div class="result-info">
          <div class="result-title">${esc(p.title)}</div>
          <div class="result-channel">${esc(p.channel)}</div>
        </div>
        <div style="font-size:18px;flex:none">${sportIcon(p.sport || p.channel)}</div>
      </div>`).join('');
  } catch (e) {}
}

/* ═══════════════ CE SOIR ═══════════════ */
const SPORT_COLOR = { Football:'#22c55e', Rugby:'#3b82f6', Tennis:'#f59e0b', Basket:'#ff6b35', Moto:'#a855f7', Formule:'#a855f7', Cyclisme:'#06b6d4', Boxe:'#e8304a' };
function sportColor(s) { return Object.entries(SPORT_COLOR).find(([k]) => (s||'').includes(k))?.[1] || 'var(--accent)'; }

function tonightWhen(startMs, dateStr) {
  const diff = startMs - Date.now();
  if (diff <= 0 && diff > -3 * 3600000) return { label: '<span class="live-dot-small"></span>En direct', cls: 'live' };
  if (diff <= 0) return null;
  if (diff < 60 * 60000) { const m = Math.ceil(diff / 60000); return { label: `Dans ${m} min`, cls: m < 30 ? 'soon' : 'later' }; }
  if (diff < 24 * 3600000) {
    const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000);
    return { label: `Dans ${h}h${m ? String(m).padStart(2,'0') : ''}`, cls: h < 2 ? 'soon' : 'later' };
  }
  // Autre jour : affiche le jour
  const d = new Date(startMs);
  const jours = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
  return { label: `${jours[d.getDay()]} ${d.getDate()}/${d.getMonth()+1}`, cls: 'later' };
}

function renderTonightSection() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const cutoffMs = Date.now() + 7 * 24 * 3600000; // prochains 7 jours
  const items = programs
    .map(p => ({ ...p, startMs: new Date(`${p.date}T${p.start}`).getTime() }))
    .filter(p => {
      if (p.startMs <= Date.now() - 3 * 3600000) return false; // déjà passé
      if (p.startMs > cutoffMs) return false;
      // Pour aujourd'hui : uniquement à partir de 17h
      if (p.date === today) { const [h] = (p.start || '00:00').split(':').map(Number); return h >= 17; }
      // Pour les autres jours : seulement les matchs prioritaires (F1, L1, UCL)
      return eventPriority(p.title, p.sport, p.channel) <= 2;
    })
    .sort((a, b) => {
      const pa = eventPriority(a.title, a.sport, a.channel);
      const pb = eventPriority(b.title, b.sport, b.channel);
      if (pa !== pb) return pa - pb;
      return a.startMs - b.startMs;
    });

  const sec = $('tonight-section');
  if (!sec) return;
  sec.hidden = !items.length;
  if (!items.length) return;

  $('tonight-count').textContent = items.length + ' match' + (items.length > 1 ? 's' : '');
  // Titre dynamique selon horizon
  const hasTonight = items.some(p => p.date === today);
  const titleEl = $('tonight-title');
  if (titleEl) titleEl.textContent = hasTonight ? '🌙 Ce soir' : '📅 À venir';

  $('tonight-list').innerHTML = items.map(p => {
    const ch = channels.find(c => c.name === p.channel);
    const hasUrl = !!(ch && ch.has_url);
    const when = tonightWhen(p.startMs, p.date);
    const color = sportColor(p.sport || ch?.category || '');
    const emoji = sportEmoji(p.sport || ch?.category || '');
    if (!when) return '';
    return `
    <div class="tonight-card${hasUrl ? ' clickable' : ''}" data-ch="${esc(p.channel)}" style="--sport-color:${color}">
      <div class="tonight-emoji">${emoji}</div>
      <div class="tonight-time">${esc(p.start)}</div>
      <div class="tonight-info">
        <div class="tonight-title">${esc(p.title)}</div>
        <div class="tonight-meta">${esc(p.channel)}${p.sport ? ' · ' + esc(p.sport) : ''}</div>
      </div>
      <div class="tonight-when ${when.cls}">${when.label}</div>
      ${hasUrl ? `<button class="tonight-watch" data-ch="${esc(p.channel)}">▶ Regarder</button>` : ''}
    </div>`;
  }).join('');

  $('tonight-list').addEventListener('click', e => {
    const btn = e.target.closest('.tonight-watch, .tonight-card.clickable');
    if (!btn) return;
    const chName = btn.dataset.ch || btn.closest('[data-ch]')?.dataset.ch;
    if (!chName) return;
    const ch = channels.find(c => c.name === chName);
    if (!ch || !ch.has_url) return;
    const prog = programs.find(x => x.channel === chName);
    openPlayerByChannel(ch, ch.name, prog ? prog.title : (ch.category || 'Sport'), btn);
  });
}

/* Toggle sections Ce soir / Résultats */
function initToggle(btnId, contentId) {
  const btn = $(btnId), content = $(contentId);
  if (!btn || !content) return;
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', !open);
    btn.textContent = !open ? 'Masquer ▴' : 'Voir ▾';
    content.hidden = open;
  });
}
initToggle('tonight-toggle', 'tonight-list');
initToggle('results-toggle', 'results-grid');

let _tonightTimer = null;
function startTonightRefresh() {
  clearInterval(_tonightTimer);
  _tonightTimer = setInterval(() => {
    document.querySelectorAll('.tonight-when').forEach(el => {
      const card = el.closest('.tonight-card');
      const chName = card?.dataset.ch;
      const p = programs.find(x => x.channel === chName && card.querySelector('.tonight-time')?.textContent === x.start);
      if (!p) return;
      const when = tonightWhen(new Date(`${p.date}T${p.start}`).getTime());
      if (when) { el.innerHTML = when.label; el.className = 'tonight-when ' + when.cls; }
    });
  }, 60 * 1000);
}

/* ═══════════════ NOTIFICATIONS PUSH ═══════════════ */
function urlBase64ToUint8Array(b64) {
  const pad = '='.repeat((4 - b64.length % 4) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return new Uint8Array([...raw].map(c => c.charCodeAt(0)));
}

async function setupPush() {
  const btn = $('notif-btn');
  if (!btn) return;
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  btn.hidden = false;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    const existing = await reg.pushManager.getSubscription();
    if (existing) btn.classList.add('subscribed');
    btn.addEventListener('click', async () => {
      try {
        const r = await navigator.serviceWorker.ready;
        const sub = await r.pushManager.getSubscription();
        if (sub) {
          await sub.unsubscribe();
          await api('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } });
          btn.classList.remove('subscribed');
          btn.title = 'Activer les notifications de matchs';
        } else {
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') return;
          const { publicKey } = await api('/push/vapid-key');
          const newSub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
          await api('/push/subscribe', { method: 'POST', body: newSub.toJSON() });
          btn.classList.add('subscribed');
          btn.title = 'Désactiver les notifications';
        }
      } catch (e) { console.warn('push:', e.message); }
    });
  } catch (e) { console.warn('sw register:', e.message); }
}

/* ═══════════════ DÉMARRAGE ═══════════════ */
SS.user = null;
function _loadPopunder() {
  var pu = document.createElement('script');
  pu.async = true; pu.dataset.cfasync = 'false';
  pu.src = 'https://capitalhospitals.org/1/583fddb77c4fcca5f1bbb21e05b22e49';
  document.head.appendChild(pu);
}

function _startAdRefresh() {
  var INTERVAL = 60000; // 60 secondes
  setInterval(function() {
    if (document.hidden) return; // onglet en arrière-plan : on ne compte pas
    var modal = $('player-modal');
    if (modal && modal.classList.contains('open')) return; // player ouvert : on ne dérange pas
    document.querySelectorAll('#top-ad-frame iframe, .rail-ad iframe').forEach(function(iframe) {
      try {
        iframe.contentWindow.location.reload();
      } catch(e) {
        // fallback : reset src
        var s = iframe.src; iframe.src = ''; iframe.src = s;
      }
    });
  }, INTERVAL);
}

api('/auth/me').then(function(r) {
  currentUser = r.user; SS.user = r.user || null; updateNavUser();
  if (r.user && r.user.no_ads) {
    document.querySelectorAll('.rail-ad, #top-ad-frame').forEach(function(el) { el.style.setProperty('display', 'none', 'important'); });
  } else {
    _loadPopunder();
    _startAdRefresh();
  }
}).catch(function() { SS.user = null; _loadPopunder(); _startAdRefresh(); });
/* ═══════════════ SEO DYNAMIQUE ═══════════════ */
function updateSEO() {
  const now = new Date();

  // 1. Titre dynamique selon les events en cours/à venir
  const live = streams.filter(s => s.live && s.channel);
  const upcoming = programs.filter(p => {
    const { start, end } = SS.programRange(p);
    return start && now >= start && now < end;
  });

  let titlePrefix = '';
  if (live.length) {
    titlePrefix = '🔴 EN DIRECT — ';
  } else if (upcoming.length) {
    const prio = upcoming.sort((a, b) => eventPriority(a.title, a.sport, a.channel) - eventPriority(b.title, b.sport, b.channel))[0];
    titlePrefix = prio.title + ' — ';
  }
  document.title = titlePrefix + 'SportStream | Streaming Sport Gratuit';

  // 2. Schema.org SportsEvent pour les prochains programmes
  const next7days = programs.filter(p => {
    const diff = (new Date(p.date) - new Date(new Date().toISOString().slice(0, 10))) / 86400000;
    return diff >= 0 && diff <= 7 && p.title && p.channel;
  }).slice(0, 10);

  const events = next7days.map(p => ({
    '@type': 'SportsEvent',
    'name': p.title,
    'startDate': p.date + (p.start ? 'T' + p.start + ':00' : ''),
    'location': { '@type': 'VirtualLocation', 'url': 'https://sportingstream.site' },
    'organizer': { '@type': 'Organization', 'name': 'SportStream' },
    'sport': p.sport || 'Sport',
    'url': 'https://sportingstream.site'
  }));

  if (events.length) {
    let el = document.getElementById('ld-events');
    if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ld-events'; document.head.appendChild(el); }
    el.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': events });
  }
}

loadAll();
startTonightRefresh();
setupPush();
loadFixtures();

/* ═══════════════ FIXTURES ═══════════════ */
let fixturesData = null;
let activeLeagueId = null;

async function loadFixtures() {
  const list = $('fixtures-list');
  if (!list) return;
  list.innerHTML = '<div class="fixtures-loading"><div class="spinner"></div>Chargement des matchs...</div>';
  try {
    const data = await SS.api('/fixtures');
    fixturesData = data;
    renderFixtureTabs(data.leagues);
    if (data.leagues.length) renderFixtureList(data.leagues[0].id, data.fixtures);
  } catch(e) {
    if (list) list.innerHTML = '<div class="fixtures-empty">Impossible de charger les matchs.</div>';
  }
}

function renderFixtureTabs(leagues) {
  const tabs = $('fixtures-tabs');
  if (!tabs) return;
  const LEAGUE_EMOJI = { '4334': '🇫🇷', '4480': '⭐', '4328': '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '4335': '🇪🇸', '4387': '🏀', '4443': '🥊', '4370': '🏎️' };
  tabs.innerHTML = leagues.map(l =>
    `<button class="fixtures-tab${activeLeagueId === l.id || (!activeLeagueId && l === leagues[0]) ? ' active' : ''}"
      data-id="${esc(l.id)}" role="tab">
      <span>${LEAGUE_EMOJI[l.id] || '🏆'}</span>${esc(l.name)}
    </button>`
  ).join('');
  tabs.querySelectorAll('.fixtures-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.querySelectorAll('.fixtures-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeLeagueId = btn.dataset.id;
      renderFixtureList(activeLeagueId, fixturesData.fixtures);
    });
  });
}

function renderFixtureList(leagueId, fixtures) {
  const list = $('fixtures-list');
  if (!list) return;
  const events = (fixtures[leagueId] || []);
  if (!events.length) { list.innerHTML = '<div class="fixtures-empty">Aucun match prévu.</div>'; return; }
  const league = fixturesData.leagues.find(l => l.id === leagueId);
  const isSingle = league && (league.sport === 'f1' || league.sport === 'ufc');
  const isBasket = league && league.sport === 'basket';
  list.innerHTML = events.map(e => isSingle ? renderF1Card(e) : renderFootballCard(e, isBasket)).join('');
}

function formatFixtureDate(dateStr, timeStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T' + (timeStr || '00:00') + ':00');
  if (isNaN(d)) return dateStr;
  const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const months = ['jan', 'fév', 'mar', 'avr', 'mai', 'jun', 'jul', 'aoû', 'sep', 'oct', 'nov', 'déc'];
  return days[d.getDay()] + ' ' + d.getDate() + ' ' + months[d.getMonth()];
}

function renderFootballCard(e, isBasket = false) {
  const placeholder = isBasket ? '🏀' : '⚽';
  const homeBadge = e.homeBadge ? `<img class="fixture-badge" src="${esc(e.homeBadge)}" alt="${esc(e.home)}" loading="lazy" onerror="this.style.display='none'">` : `<div class="fixture-badge-placeholder">${placeholder}</div>`;
  const awayBadge = e.awayBadge ? `<img class="fixture-badge" src="${esc(e.awayBadge)}" alt="${esc(e.away)}" loading="lazy" onerror="this.style.display='none'">` : `<div class="fixture-badge-placeholder">${placeholder}</div>`;
  const dateStr = formatFixtureDate(e.date, e.time);
  const timeStr = e.time ? e.time.slice(0,5) : '';
  // Conversion heure UTC → locale
  let localTime = timeStr;
  if (e.date && e.time) {
    try {
      const d = new Date(e.date + 'T' + e.time + ':00Z');
      localTime = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
    } catch {}
  }
  return `<div class="fixture-card">
    <div class="fixture-matchup">
      <div class="fixture-team">${homeBadge}<span class="fixture-name">${esc(e.home || '')}</span></div>
      <div class="fixture-vs">VS</div>
      <div class="fixture-team">${awayBadge}<span class="fixture-name">${esc(e.away || '')}</span></div>
    </div>
    <div class="fixture-meta">
      <span class="fixture-date">${esc(dateStr)}</span>
      ${e.round ? `<span class="fixture-round">J${esc(String(e.round))}</span>` : ''}
      ${localTime ? `<span class="fixture-time">${esc(localTime)}</span>` : ''}
    </div>
  </div>`;
}

function renderF1Card(e) {
  const emoji = e.title && (e.title.toLowerCase().includes('ufc') || e.title.toLowerCase().includes('fight')) ? '🥊' : '🏎️';
  const thumb = e.thumb ? `<img class="fixture-f1-thumb" src="${esc(e.thumb)}" alt="" loading="lazy" onerror="this.style.display='none'">` : `<div class="fixture-f1-thumb" style="display:flex;align-items:center;justify-content:center;font-size:24px">${emoji}</div>`;
  const dateStr = formatFixtureDate(e.date, e.time);
  let localTime = e.time ? e.time.slice(0,5) : '';
  if (e.date && e.time) {
    try {
      const d = new Date(e.date + 'T' + e.time + ':00Z');
      localTime = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
    } catch {}
  }
  return `<div class="fixture-card f1">
    ${thumb}
    <div class="fixture-f1-info">
      <div class="fixture-f1-title">${esc(e.title)}</div>
      <div class="fixture-f1-sub">${esc(dateStr)}${localTime ? ' · ' + localTime : ''}${e.venue ? ' · ' + esc(e.venue) : ''}</div>
    </div>
  </div>`;
}

/* Dissuasion (pas une vraie sécurité) : clic droit et raccourcis d'inspection bloqués */
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (e.key === 'F12' ||
      ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(k)) ||
      ((e.ctrlKey || e.metaKey) && e.altKey && ['i', 'j', 'c'].includes(k)) ||   // macOS
      ((e.ctrlKey || e.metaKey) && ['u', 's'].includes(k))) {                    // code source, enregistrer
    e.preventDefault(); e.stopPropagation();
  }
}, true);
document.addEventListener('dragstart', e => e.preventDefault());
