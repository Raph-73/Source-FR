/* SportStream — fonctions partagées (site + admin) */
(function (global) {
  'use strict';

  /* Échappement HTML (anti-XSS) : tout texte venant de la base passe par ici */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* N'accepte que les URL https:// */
  function safeUrl(url) {
    if (!url) return '';
    const s = String(url);
    if (s.startsWith('/proxy?url=')) return s;
    try { const u = new URL(s); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; } catch (e) { return ''; }
  }
  function safeColor(c, fallback = '#e8304a') { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : fallback; }
  /* Couleur lisible sur fond sombre */
  function readableColor(hex) {
    hex = safeColor(hex);
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 >= 0.25) return hex;
    const mix = v => Math.round(v + (255 - v) * 0.55);
    return '#' + [mix(r), mix(g), mix(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  /* Dates (heure locale du visiteur) */
  function localDate(dateStr, timeStr) {
    const [y, mo, d] = dateStr.split('-').map(Number);
    const [h, mi] = (timeStr || '00:00').split(':').map(Number);
    return new Date(y, mo - 1, d, h, mi, 0);
  }
  /* {start, end} ; une fin avant le début = l'émission finit le lendemain */
  function programRange(p) {
    if (!p.date) return { start: null, end: null };
    const start = localDate(p.date, p.start || '00:00');
    let end = localDate(p.date, p.end || '23:59');
    if (p.end && p.start && end <= start) end = new Date(end.getTime() + 86400000);
    return { start, end };
  }
  function todayStr(d = new Date()) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const sortChannels   = l => [...l].sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.name.localeCompare(b.name));
  const sortCategories = l => [...l].sort((a, b) => (a.order || 0) - (b.order || 0));

  /* Appel à l'API du serveur. Lève une Error avec le message du serveur. */
  async function api(path, { method = 'GET', body } = {}) {
    const opts = { method, credentials: 'same-origin', headers: { 'Accept': 'application/json' } };
    if (method !== 'GET') {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body ?? {});
    }
    let res;
    try { res = await fetch('/api' + path, opts); }
    catch (e) { throw new Error('Serveur injoignable. Vérifie ta connexion.'); }
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      const err = new Error((data && data.error) || 'Erreur ' + res.status);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  global.SS = { escapeHtml, safeUrl, safeColor, readableColor, localDate, programRange, todayStr, sortChannels, sortCategories, api };
})(window);
