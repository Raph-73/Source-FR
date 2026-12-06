/* api.moviez.ac player. hls.js, or native HLS on Safari/iOS. The page carries a 15-min token;
   POST /api/v2/stream {t} returns the HLS link. Plain ES5 on purpose (old Smart TVs / Android WebViews). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var root = $('p2'), v = $('v'), ui = $('ui'), big = $('big'), spin = $('spin'), msg = $('msg'), menu = $('menu');
  var cfg = window.P2 || {};
  var hls = null, data = null, started = false, hideT = 0, nextT = 0, speeds = [1, 1.25, 1.5, 2, 0.75], spdI = 0, retries = 0, subTouched = false, subPick = null;
  function plEvent(n, p) { try { if (window.plausible) window.plausible(n, { props: p || {} }); } catch (e) {} }
  function embedderHost() { try { return document.referrer ? new URL(document.referrer).hostname : '(direct)'; } catch (e) { return '(direct)'; } }
  var embedder = embedderHost();
  var marks = {};
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
             set: function (k, x) { try { localStorage.setItem(k, x); } catch (e) {} } };

  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  // Resume when the saved spot is at least 20s in, and not in the last 8%
  // (on a title of 10 minutes or more, also not in the last 90s).
  var savedTarget = 0, fromVisit = false, resumeHold = false, resumeHoldUntil = 0, lastSavedAt = -1;
  function posKey() { return 'p2t:' + location.pathname; }
  function readSaved() {
    var raw = LS.get(posKey()) || '', bits = String(raw).split('/');
    return { t: parseInt(bits[0], 10) || 0, d: parseInt(bits[1], 10) || 0 };
  }
  function qualifies(t, d) {
    if (!(t >= 20) || t > 36000) return false;
    if (!(d > 0)) return true;
    if (t >= d - 1) return false;
    if (t / d >= 0.92) return false;
    if (d >= 600 && t >= d - 90) return false;
    return true;
  }
  function savedResume() { var s = readSaved(); return qualifies(s.t, s.d) ? s.t : 0; }
  function writePos(t, d) {
    t = Math.floor(t || 0); d = (d && isFinite(d)) ? Math.floor(d) : 0;
    if (!qualifies(t, d)) { LS.set(posKey(), '0'); return; }
    LS.set(posKey(), d ? (t + '/' + d) : String(t));
  }
  function showResume(t) {
    var label = 'Reprendre à ' + fmt(t);
    $('resumet').textContent = fmt(t);
    $('resumego').setAttribute('aria-label', label);
    $('big').setAttribute('aria-label', label);
    $('resume').hidden = false;
  }
  function hideResume() { $('resume').hidden = true; $('big').setAttribute('aria-label', 'Lecture'); }
  function maybeSave(force) {
    if (!started || v.ended) return;
    var t = v.currentTime || 0, d = v.duration || 0;
    if (resumeHold) {
      if (t + 2 < savedTarget && Date.now() < resumeHoldUntil) return;
      resumeHold = false;
    }
    if (!force && lastSavedAt >= 0 && Math.abs(t - lastSavedAt) < 5) return;
    lastSavedAt = t;
    writePos(t, d);
  }
  function dropResume() {
    savedTarget = 0; fromVisit = false; resumeHold = false; hideResume(); LS.set(posKey(), '0');
  }
  function restartFromZero(e) {
    if (e) e.stopPropagation();
    dropResume();
    if (!started) { start(true); return; }
    try { v.currentTime = 0; } catch (err) {}
    if (hls && hls.startLoad) { try { hls.startLoad(0); } catch (err2) {} }
    play();
  }
  function state(s) { root.setAttribute('data-state', s); spin.hidden = s !== 'loading'; }
  function say(t, ms) { msg.textContent = t; msg.hidden = false; if (ms) setTimeout(function () { msg.hidden = true; }, ms); }
  function bump() { root.classList.remove('idle-ui'); clearTimeout(hideT); hideT = setTimeout(function () { if (!v.paused && menu.hidden) root.classList.add('idle-ui'); }, 2800); }
  function speedLabel(n) { return (n === 1 ? '1×' : n + '×'); }

  function getStream() {
    return fetch('/api/v2/stream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ t: cfg.t }) }).then(function (r) {
        if (r.status === 401) { var e = new Error('expired'); e.code = 401; throw e; }
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      });
  }
  function reloadAt(t) { try { sessionStorage.setItem('p2pos:' + location.pathname, String(Math.floor(t || 0))); } catch (e) {} location.reload(); }

  function attach(d, at, autoplay) {
    data = d;
    var resume = at || 0, recovery = !!resume;
    if (!resume) { try { resume = parseInt(sessionStorage.getItem('p2pos:' + location.pathname) || '0', 10) || 0; sessionStorage.removeItem('p2pos:' + location.pathname); } catch (e) {} recovery = !!resume; }
    if (recovery) { fromVisit = false; resumeHold = false; }
    else if (!resume) {
      resume = savedResume();
      if (resume) { savedTarget = resume; fromVisit = true; resumeHold = true; resumeHoldUntil = Date.now() + 20000; }
    }
    if (window.Hls && window.Hls.isSupported()) {
      if (hls) { try { hls.destroy(); } catch (e) {} }
      hls = new window.Hls({ maxBufferLength: 30, startPosition: resume || -1 });
      hls.loadSource(d.hls); hls.attachMedia(v);
      hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
        applySubPref();
        setTimeout(applySubPref, 400);
        checkResumeStillValid();
        if (autoplay) play();
      });
      hls.on(window.Hls.Events.SUBTITLE_TRACKS_UPDATED, function () { applySubPref(); });
      hls.on(window.Hls.Events.AUDIO_TRACKS_UPDATED, function () { pickAudio(); buildMenu(); });
      hls.on(window.Hls.Events.AUDIO_TRACK_SWITCHED, function () { buildMenu(); });
      hls.on(window.Hls.Events.ERROR, function (ev, er) {
        if (!er || !er.fatal) return;
        if (er.type === window.Hls.ErrorTypes.MEDIA_ERROR) { try { hls.recoverMediaError(); return; } catch (e) {} }
        if (retries++ < 2) {
          var t = v.currentTime || 0;
          if (resumeHold && savedTarget && t + 2 < savedTarget) t = savedTarget;
          getStream().then(function (n) { attach(n, t, !v.paused || autoplay); }).catch(function (e) { e.code === 401 ? reloadAt(t) : fail(); });
        }
        else fail();
      });
    } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = d.hls;
      v.addEventListener('loadedmetadata', function f() {
        v.removeEventListener('loadedmetadata', f);
        if (resume) v.currentTime = resume;
        checkResumeStillValid();
        pickAudio(); buildMenu();
      });
      if (autoplay) play();
    } else { fail(); }
  }
  function fail() { plEvent('Player2 Error', { site: embedder }); state('paused'); say('Lecture impossible pour le moment. Réessayez dans quelques minutes.'); }

  function start(autoplay) {
    if (started) { play(); return; }
    hideResume();
    started = true; root.classList.add('started'); state('loading');
    getStream().then(function (d) { attach(d, 0, autoplay !== false); })
      .catch(function (e) {
        if (e.code === 401) reloadAt(0);
        else { started = false; root.classList.remove('started'); if (savedResume()) showResume(savedResume()); fail(); }
      });
  }
  function play() {
    var p = v.play();
    if (p && p.catch) p.catch(function () {
      v.muted = true; root.classList.add('muted'); $('unmute').hidden = false;
      var q = v.play(); if (q && q.catch) q.catch(function () { state('paused'); });
    });
  }
  function toggle() {
    if (chromeCastOn()) { castToggle(); return; }
    if (!started) return start(true); if (v.paused || v.ended) play(); else v.pause();
  }
  function seek(dt) {
    if (chromeCastOn()) { castSeekBy(dt); return; }
    if (!started) return;
    v.currentTime = Math.max(0, Math.min((v.duration || 0) - 0.5, v.currentTime + dt));
    var flash = $('seekflash');
    if (flash) { flash.textContent = (dt > 0 ? '+' : '-') + Math.abs(dt) + ' s'; flash.hidden = false; clearTimeout(flash._t); flash._t = setTimeout(function () { flash.hidden = true; }, 650); }
    bump();
  }
  function checkResumeStillValid() {
    if (!fromVisit) return;
    var d = v.duration || 0;
    if (!(d > 0) || !isFinite(d)) return;
    if (qualifies(savedTarget, d)) return;
    try { v.currentTime = 0; } catch (e) {}
    if (hls && hls.startLoad) { try { hls.startLoad(0); } catch (e2) {} }
    dropResume();
  }

  v.addEventListener('playing', function () {
    if (!marks.play) { marks.play = 1; plEvent('Player2 Play', { site: embedder, lang: cfg.lang || '' }); }
    if (!marks.subs) { marks.subs = 1; applySubPref(); }
    state('playing'); msg.hidden = true; bump(); $('pplab').textContent = 'Pause';
  });
  v.addEventListener('pause', function () {
    if (chromeCastOn()) { state('playing'); return; }
    if (!v.ended) state('paused'); root.classList.remove('idle-ui'); $('pplab').textContent = 'Lecture'; maybeSave(true);
  });
  v.addEventListener('waiting', function () { if (!v.paused) state('loading'); });
  v.addEventListener('timeupdate', function () {
    var d = v.duration || 0, t = v.currentTime || 0;
    $('cur').textContent = fmt(t); $('dur').textContent = fmt(d);
    var pct = d ? (100 * t / d) : 0; $('prog').style.width = pct + '%'; $('knob').style.left = pct + '%';
    try { if (v.buffered.length) $('buf').style.width = (100 * v.buffered.end(v.buffered.length - 1) / d) + '%'; } catch (e) {}
    if (d) [25, 50, 75].forEach(function (m) { if (!marks[m] && pct >= m) { marks[m] = 1; plEvent('Player2 Progress', { site: embedder, pct: String(m) }); } });
    if (d) checkResumeStillValid();
    maybeSave(false);
    paintCues();
  });
  v.addEventListener('volumechange', function () { root.classList.toggle('muted', v.muted || v.volume === 0); var r = $('volr'); if (r) r.value = v.muted ? 0 : v.volume; });
  v.addEventListener('ended', function () {
    if (!marks[100]) { marks[100] = 1; plEvent('Player2 Progress', { site: embedder, pct: '100' }); }
    state('paused'); dropResume();
    offerNext();
  });
  $('nextgo') && $('nextgo').addEventListener('click', function () { location.href = root.getAttribute('data-next'); });
  $('nextno') && $('nextno').addEventListener('click', function () { clearInterval(nextT); $('nextbox').hidden = true; });
  $('unmute').addEventListener('click', function (e) { e.stopPropagation(); v.muted = false; if (!v.volume) v.volume = 1; this.hidden = true; });
  $('resume').addEventListener('click', function (e) { e.stopPropagation(); });
  $('resumego').addEventListener('click', function (e) { e.stopPropagation(); if (!started) start(true); else play(); });
  $('resumeno').addEventListener('click', restartFromZero);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') maybeSave(true); });
  window.addEventListener('pagehide', function () { maybeSave(true); });

  big.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
  ui.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-a]') : null; if (!b) return; e.stopPropagation();
    var a = b.getAttribute('data-a');
    if (a === 'play') toggle();
    else if (a === 'back') seek(-10);
    else if (a === 'fwd') seek(10);
    else if (a === 'mute') { v.muted = !v.muted; if (!v.muted && !v.volume) v.volume = 1; LS.set('p2m', v.muted ? '1' : '0'); pushCastVolume(); }
    else if (a === 'speed') { spdI = (spdI + 1) % speeds.length; v.playbackRate = speeds[spdI]; $('spdlab').textContent = speedLabel(speeds[spdI]); }
    else if (a === 'cast') onCastClick();
    else if (a === 'fs') fullscreen();
    else if (a === 'menu' || a === 'subs' || a === 'audio') {
      var same = !menu.hidden && menu.getAttribute('data-focus') === a;
      if (same) menu.hidden = true;
      else { buildMenu(a); menu.hidden = false; }
    }
    bump();
  });
  var volr = $('volr');
  if (volr) volr.addEventListener('input', function () { v.volume = parseFloat(volr.value); v.muted = v.volume === 0; LS.set('p2v', String(v.volume)); pushCastVolume(); });
  function fullscreen() {
    var d = document, el = root;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    if (el.requestFullscreen) el.requestFullscreen().catch(function () {}); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
  }
  var clickTimer = 0;
  function onChrome(e) { return e.target.closest && (e.target.closest('.p2-ui') || e.target.closest('.p2-menu') || e.target.closest('.p2-next') || e.target.closest('.p2-unmute') || e.target.closest('.p2-hero') || e.target.closest('.p2-api')); }
  root.addEventListener('click', function (e) {
    if (onChrome(e)) return;
    menu.hidden = true;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(function () { toggle(); }, 240);
  });
  root.addEventListener('dblclick', function (e) { if (onChrome(e)) return; clearTimeout(clickTimer); fullscreen(); });
  root.addEventListener('mousemove', bump); root.addEventListener('touchstart', bump, { passive: true });
  root.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === ' ' || k === 'k') { e.preventDefault(); toggle(); } else if (k === 'ArrowRight') seek(10); else if (k === 'ArrowLeft') seek(-10);
    else if (k === 'f') fullscreen(); else if (k === 'm') v.muted = !v.muted;
    else if (k === 'ArrowUp') { e.preventDefault(); v.volume = Math.min(1, v.volume + 0.1); } else if (k === 'ArrowDown') { e.preventDefault(); v.volume = Math.max(0, v.volume - 0.1); }
  });

  var track = $('track'), tip = $('tip'), drag = false;
  function posAt(e) { var r = track.getBoundingClientRect(), x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; return Math.max(0, Math.min(1, x / r.width)); }
  function seekTo(e) {
    if (chromeCastOn()) { castSeekFrac(posAt(e)); return; }
    if (!started || !v.duration) return; v.currentTime = posAt(e) * v.duration;
  }
  track.addEventListener('mousedown', function (e) { drag = true; seekTo(e); });
  track.addEventListener('touchstart', function (e) { drag = true; seekTo(e); }, { passive: true });
  document.addEventListener('mousemove', function (e) { if (drag) seekTo(e); });
  document.addEventListener('touchmove', function (e) { if (drag) seekTo(e); }, { passive: true });
  document.addEventListener('mouseup', function () { drag = false; }); document.addEventListener('touchend', function () { drag = false; });
  track.addEventListener('mousemove', function (e) { if (!v.duration) return; var p = posAt(e); tip.hidden = false; tip.style.left = (p * 100) + '%'; tip.textContent = fmt(p * v.duration); });
  track.addEventListener('mouseleave', function () { tip.hidden = true; });

  var LANGN = { fr: 'Français', fre: 'Français', fra: 'Français', en: 'Anglais', eng: 'Anglais', ja: 'Japonais', jpn: 'Japonais', es: 'Espagnol', spa: 'Espagnol',
                de: 'Allemand', ger: 'Allemand', deu: 'Allemand', it: 'Italien', ita: 'Italien', pt: 'Portugais', por: 'Portugais', ko: 'Coréen', kor: 'Coréen',
                zh: 'Chinois', zho: 'Chinois', ar: 'Arabe', ara: 'Arabe', ru: 'Russe', rus: 'Russe', tr: 'Turc', hi: 'Hindi', hin: 'Hindi', nl: 'Néerlandais',
                pl: 'Polonais', sv: 'Suédois', oc: 'Occitan', oci: 'Occitan' };
  var ISO2 = { fra: 'fr', fre: 'fr', eng: 'en', spa: 'es', deu: 'de', ger: 'de', ita: 'it', por: 'pt', jpn: 'ja', kor: 'ko', zho: 'zh', ara: 'ar', rus: 'ru', nld: 'nl' };
  function iso2(track) { var l = (track.lang || track.language || '').toLowerCase(); return ISO2[l] || l.slice(0, 2); }
  function trackName(tr, i) { var l = (tr.lang || tr.language || '').toLowerCase(); return LANGN[l] || LANGN[iso2(tr)] || tr.name || tr.label || ('Piste ' + (i + 1)); }
  function audioList() {
    if (hls && hls.audioTracks && hls.audioTracks.length) return { via: 'hls', list: hls.audioTracks };
    var nat = v.audioTracks;
    if (nat && nat.length > 1) {
      var list = [];
      for (var i = 0; i < nat.length; i++) list.push(nat[i]);
      return { via: 'native', list: list };
    }
    return { via: '', list: [] };
  }
  var audioPicked = false;
  function wantAudio() {
    var urlLang = (cfg.lang || '').toLowerCase();
    if (urlLang === 'vostfr' || urlLang === 'vo') return 'orig';
    if (urlLang && urlLang !== 'vf' && urlLang !== 'multi' && urlLang !== 'auto') return iso2({ lang: urlLang });
    return LS.get('p2a') || 'fr';
  }
  function pickAudio() {
    var pack = audioList();
    if (audioPicked || pack.list.length < 2) return;
    var want = wantAudio(), idx = -1;
    pack.list.forEach(function (tr, i) {
      var l = iso2(tr);
      if (idx < 0 && want === 'orig' && l && l !== 'fr') idx = i;
      if (idx < 0 && want !== 'orig' && l === want) idx = i;
    });
    if (idx < 0) return;
    audioPicked = true;
    if (pack.via === 'hls' && idx !== hls.audioTrack) hls.audioTrack = idx;
    if (pack.via === 'native') { for (var i = 0; i < v.audioTracks.length; i++) v.audioTracks[i].enabled = i === idx; }
  }
  function trackEls() {
    var out = [], nodes = v.getElementsByTagName('track'), i;
    for (i = 0; i < nodes.length; i++) out.push(nodes[i]);
    return out;
  }
  function escCue(s) {
    return String(s).replace(/[&<>]/g, function (c) {
      return c === '&' ? '&amp;' : (c === '<' ? '&lt;' : '&gt;');
    });
  }
  function parseTs(s) {
    var p = String(s || '').trim().replace(',', '.').split(':'), n = p.length, sec = 0;
    if (n >= 3) sec = (+p[n - 3]) * 3600 + (+p[n - 2]) * 60 + parseFloat(p[n - 1]);
    else if (n === 2) sec = (+p[0]) * 60 + parseFloat(p[1]);
    else sec = parseFloat(p[0]);
    return isNaN(sec) ? 0 : sec;
  }
  function parseVtt(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    var cues = [], i = 0, line, parts, buf;
    while (i < lines.length) {
      line = lines[i];
      if (line.indexOf('-->') > 0) {
        parts = line.split('-->');
        i++;
        buf = [];
        while (i < lines.length && lines[i] !== '') { buf.push(lines[i].replace(/<[^>]*>/g, '')); i++; }
        cues.push({ s: parseTs(parts[0]), e: parseTs(String(parts[1] || '').replace(/^\s+/, '').split(/[ \t]/)[0]), t: buf.join('\n') });
      }
      i++;
    }
    return cues;
  }
  function loadTrack(el) {
    if (!el || el._cues || el._loading) return;
    el._loading = 1;
    var x = new XMLHttpRequest();
    x.open('GET', el.getAttribute('src'), true);
    x.onload = function () {
      el._cues = parseVtt(x.responseText || '');
      el._loading = 0;
      paintCues();
    };
    x.onerror = function () { el._loading = 0; };
    x.send();
  }
  function paintCues() {
    var box = $('cues'); if (!box) return;
    if (subPick && !(hls && hls.subtitleTracks && hls.subtitleTracks.length)) muteNativeSubs();
    var bits = [], cues, ct, i, lines, k, html = '';
    if (subPick && subPick._cues && !(hls && hls.subtitleTracks && hls.subtitleTracks.length && hls.subtitleTrack >= 0)) {
      ct = v.currentTime || 0;
      cues = subPick._cues;
      for (i = 0; i < cues.length; i++) {
        if (ct >= cues[i].s && ct < cues[i].e) {
          lines = String(cues[i].t || '').split('\n');
          for (k = 0; k < lines.length; k++) if (lines[k]) bits.push(lines[k]);
        }
      }
    }
    for (i = 0; i < bits.length; i++) html += '<span>' + escCue(bits[i]) + '</span>';
    if (box._html !== html) { box._html = html; box.innerHTML = html; }
  }
  function pickedEl(els) {
    var pref = LS.get('p2sub'), i, lang;
    if (pref === 'off' || !els.length) return null;
    if (pref && pref !== 'on') {
      for (i = 0; i < els.length; i++) {
        if ((els[i].getAttribute('srclang') || '') === pref || (els[i].getAttribute('label') || '') === pref) return els[i];
      }
      return null;
    }
    if (pref === 'on') return els[0];
    if (cfg.lang === 'vf') return null;
    for (i = 0; i < els.length; i++) {
      lang = (els[i].getAttribute('srclang') || '').toLowerCase();
      if (lang === 'fr' || lang.indexOf('fr-') === 0) return els[i];
    }
    if (els.length === 1 && (els[0].getAttribute('srclang') || '') !== (cfg.lang || '')) return els[0];
    return null;
  }
  function muteNativeSubs() {
    var list = v.textTracks, i;
    if (!list) return;
    for (i = 0; i < list.length; i++) {
      if (list[i].kind === 'subtitles' || list[i].kind === 'captions') {
        try { list[i].mode = 'disabled'; } catch (e) {}
      }
    }
  }
  function applySubPref() {
    var els = trackEls();
    muteNativeSubs();
    if (hls && hls.subtitleTracks && hls.subtitleTracks.length) {
      if (!subTouched) subPick = null;
      buildMenu(); paintCues(); return;
    }
    if (!subTouched) subPick = pickedEl(els);
    if (subPick) loadTrack(subPick);
    buildMenu();
    paintCues();
  }
  function buildMenu(focus) {
    // hls.js calls listeners with the event name as a string. Only a real
    // control ("audio", "subs", "menu") may change which section stays open.
    if (focus === 'audio' || focus === 'subs' || focus === 'menu') menu.setAttribute('data-focus', focus);
    var h = '', pack = audioList(), at = pack.list, ab = $('audiob');
    if (ab) {
      ab.hidden = at.length < 2;
      var cur = at.length ? (at[pack.via === 'hls' ? Math.max(0, hls.audioTrack) : 0] || at[0]) : null;
      if (cur) {
        var nm = trackName(cur, 0), iso = iso2(cur), code = $('acode');
        ab.title = nm; ab.setAttribute('aria-label', nm);
        if (code) code.textContent = (iso && iso.length <= 3 ? iso : 'au').toUpperCase();
      }
    }
    if (at.length > 1) {
      h += '<div data-sec="audio"><h4>Langue audio</h4>';
      at.forEach(function (tr, i) {
        var on = pack.via === 'hls' ? hls.audioTrack === i : tr.enabled;
        h += '<button data-au="' + i + '" class="' + (on ? 'on' : '') + '">' + trackName(tr, i) + '</button>';
      });
      h += '</div>';
    }
    var mid = '';
    if (hls && hls.levels && hls.levels.length > 1) {
      mid += '<h4>Qualité</h4><button data-q="-1" class="' + (hls.autoLevelEnabled ? 'on' : '') + '">Auto</button>';
      hls.levels.map(function (l, i) { return { i: i, h: l.height }; }).sort(function (a, b) { return b.h - a.h; }).forEach(function (l) {
        mid += '<button data-q="' + l.i + '" class="' + (!hls.autoLevelEnabled && hls.currentLevel === l.i ? 'on' : '') + '">' + (l.h ? l.h + 'p' : 'Niveau ' + (l.i + 1)) + '</button>';
      });
    }
    mid += '<h4>Vitesse</h4>';
    [0.75, 1, 1.25, 1.5, 2].forEach(function (s) { mid += '<button data-s="' + s + '" class="' + (v.playbackRate === s ? 'on' : '') + '">' + (s === 1 ? 'Normale' : s + '×') + '</button>'; });
    if ((v.currentTime || 0) > 2) mid += '<button data-restart="1">Depuis le début</button>';
    h += '<div data-sec="menu">' + mid + '</div>';
    var subs = hls ? hls.subtitleTracks || [] : [];
    var els = trackEls();
    var sb = $('subsb'); if (sb) sb.hidden = !(subs.length || els.length || (cfg.subs > 0));
    if (!subs.length && els.length) {
      h += '<div data-sec="subs"><h4>Sous-titres</h4><button data-tt="-1" class="' + (subPick ? '' : 'on') + '">Désactivés</button>';
      els.forEach(function (el, i) {
        h += '<button data-tt="' + i + '" class="' + (el === subPick ? 'on' : '') + '">' + (el.getAttribute('label') || el.getAttribute('srclang') || ('Piste ' + (i + 1))) + '</button>';
      });
      h += '</div>';
    }
    if (subs.length) {
      h += '<div data-sec="subs"><h4>Sous-titres</h4><button data-sub="-1" class="' + (hls.subtitleTrack === -1 ? 'on' : '') + '">Désactivés</button>';
      subs.forEach(function (t, i) { h += '<button data-sub="' + i + '" class="' + (hls.subtitleTrack === i ? 'on' : '') + '">' + trackName(t, i) + '</button>'; });
      h += '</div>';
    }
    menu.innerHTML = h;
  }
  menu.addEventListener('click', function (e) {
    e.stopPropagation(); var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-restart')) { restartFromZero(); menu.hidden = true; return; }
    if (b.hasAttribute('data-q') && hls) { var q = parseInt(b.getAttribute('data-q'), 10); hls.currentLevel = q; }
    if (b.hasAttribute('data-s')) { v.playbackRate = parseFloat(b.getAttribute('data-s')); var lab = $('spdlab'); if (lab) lab.textContent = speedLabel(v.playbackRate); }
    if (b.hasAttribute('data-au')) {
      var ai = parseInt(b.getAttribute('data-au'), 10), pack2 = audioList();
      if (pack2.via === 'hls') { hls.audioTrack = ai; LS.set('p2a', iso2(pack2.list[ai] || {})); }
      else if (pack2.via === 'native') { for (var ni = 0; ni < v.audioTracks.length; ni++) v.audioTracks[ni].enabled = ni === ai; LS.set('p2a', iso2(pack2.list[ai] || {})); }
    }
    if (b.hasAttribute('data-tt')) {
      var ti = parseInt(b.getAttribute('data-tt'), 10), els2 = trackEls();
      subTouched = true;
      subPick = ti >= 0 ? els2[ti] : null;
      if (subPick) loadTrack(subPick);
      LS.set('p2sub', subPick ? (subPick.getAttribute('srclang') || 'on') : 'off');
      muteNativeSubs();
      paintCues();
    }
    if (b.hasAttribute('data-sub') && hls) { hls.subtitleTrack = parseInt(b.getAttribute('data-sub'), 10); hls.subtitleDisplay = hls.subtitleTrack >= 0; }
    buildMenu();
  });

  (function () {
    var tag = $('apitag'); if (!tag) return;
    var on = !/[?&]badge=0/.test(location.search);
    tag.hidden = !on;
    tag.addEventListener('click', function (e) { e.stopPropagation(); });
  })();
  applySubPref();
  if (v.textTracks && v.textTracks.addEventListener) {
    v.textTracks.addEventListener('addtrack', function () { applySubPref(); });
  }
  var sv = parseFloat(LS.get('p2v')); if (!isNaN(sv)) v.volume = sv;
  if (LS.get('p2m') === '1') v.muted = true;
  root.classList.toggle('muted', v.muted);
  (function () { var s = readSaved(); if (s.t && !qualifies(s.t, s.d)) LS.set(posKey(), '0'); })();
  var airplayOn = false, frameCast = false, castHinted = false, castTick = 0, castAt = 0, castEnded = false;
  function offerNext() {
    var nx = root.getAttribute('data-next'); if (!nx) return;
    var box = $('nextbox'), n = 5; box.hidden = false; $('nextsec').textContent = n;
    clearInterval(nextT);
    nextT = setInterval(function () { n--; $('nextsec').textContent = n; if (n <= 0) { clearInterval(nextT); location.href = nx; } }, 1000);
  }
  function chromeLike() {
    var ua = navigator.userAgent || '';
    if (/SmartTV|SMART-TV|Tizen|Web0S|WebOS|BRAVIA|HbbTV|NetCast|AFT|CrKey/i.test(ua)) return false;
    return /Chrome\/|CriOS\/|Edg\//.test(ua);
  }
  function inFrame() { try { return window.top !== window.self; } catch (e) { return true; } }
  function chromeCastOn() { return root.getAttribute('data-casting') === '1'; }
  function castSession() {
    try { return (window.cast && cast.framework) ? cast.framework.CastContext.getInstance().getCurrentSession() : null; }
    catch (e) { return null; }
  }
  function castMedia() { var s = castSession(); return s && s.getMediaSession ? s.getMediaSession() : null; }
  function castPos() { var m = castMedia(); return m && m.getEstimatedTime ? (m.getEstimatedTime() || 0) : 0; }
  function castDur() { var m = castMedia(); return (m && m.media && m.media.duration) || v.duration || 0; }
  function absUrl(s) {
    if (!s) return '';
    if (/^https?:/i.test(s)) return s;
    return location.protocol + '//' + location.host + (s.charAt(0) === '/' ? s : '/' + s);
  }
  function canCast() {
    var ua = navigator.userAgent || '';
    if (/SmartTV|SMART-TV|Tizen|Web0S|WebOS|BRAVIA|HbbTV|NetCast|AFT|CrKey/i.test(ua)) return false;
    if (chromeLike()) return true;
    return /Safari\//.test(ua) && !/Chrome|CriOS|Edg\//.test(ua);
  }
  function refreshCastBtn() {
    var btn = $('castb'); if (!btn) return;
    btn.hidden = !canCast();
    if (!btn.hidden && !castHinted && /[?&]cast=1(?:&|$)/.test(location.search)) {
      castHinted = true;
      say('Choisissez la TV avec le bouton en bas à droite.', 5000);
    }
  }
  function pushCastVolume() {
    if (!chromeCastOn()) return;
    var s = castSession(); if (!s || !s.setVolume) return;
    try { s.setVolume(v.muted ? 0 : v.volume); } catch (e) {}
  }
  function paintCastTime() {
    if (!chromeCastOn()) return;
    var d = castDur(), t = castPos(), pct = d ? (100 * t / d) : 0, m = castMedia();
    $('cur').textContent = fmt(t); $('dur').textContent = fmt(d);
    $('prog').style.width = pct + '%'; $('knob').style.left = pct + '%';
    var playing = m && (m.playerState === 'PLAYING' || (window.chrome && chrome.cast && chrome.cast.media && m.playerState === chrome.cast.media.PlayerState.PLAYING));
    state(playing ? 'playing' : 'paused');
    $('pplab').textContent = playing ? 'Pause' : 'Lecture';
    castAt = t;
    if (!castEnded && m && window.chrome && chrome.cast && chrome.cast.media && m.playerState === chrome.cast.media.PlayerState.IDLE && m.idleReason === chrome.cast.media.IdleReason.FINISHED) {
      castEnded = true; offerNext();
    }
    writePos(t, d);
  }
  function leaveCast(t) {
    root.setAttribute('data-casting', '0');
    var btn = $('castb'); if (btn) btn.classList.remove('on');
    var air = $('onair'); if (air && !v.webkitCurrentPlaybackTargetIsWireless) air.hidden = true;
    if (t > 1) { try { v.currentTime = t; } catch (e) {} }
    state('paused');
    $('pplab').textContent = 'Lecture';
  }
  function castToggle() {
    var m = castMedia(); if (!m || !window.chrome || !chrome.cast) return;
    try {
      if (m.playerState === chrome.cast.media.PlayerState.PLAYING) m.pause(new chrome.cast.media.PauseRequest());
      else m.play(new chrome.cast.media.PlayRequest());
    } catch (e) {}
  }
  function castSeekBy(dt) {
    var m = castMedia(); if (!m) return;
    try {
      var r = new chrome.cast.media.SeekRequest();
      r.currentTime = Math.max(0, castPos() + dt);
      m.seek(r);
    } catch (e) {}
    bump();
  }
  function castSeekFrac(p) {
    var m = castMedia(); if (!m) return;
    try {
      var r = new chrome.cast.media.SeekRequest();
      r.currentTime = Math.max(0, p * (castDur() || 0));
      m.seek(r);
    } catch (e) {}
  }
  function castTracks(info) {
    var active = [], els, i, el, tr;
    if (hls && hls.subtitleTracks && hls.subtitleTracks.length) return active;
    if (!window.chrome || !chrome.cast || !chrome.cast.media || !chrome.cast.media.Track) return active;
    els = trackEls();
    if (!els.length) return active;
    info.tracks = [];
    for (i = 0; i < els.length; i++) {
      el = els[i];
      tr = new chrome.cast.media.Track(i + 1, chrome.cast.media.TrackType.TEXT);
      tr.trackContentId = absUrl(el.getAttribute('src'));
      tr.trackContentType = 'text/vtt';
      tr.subtype = chrome.cast.media.TextTrackType.SUBTITLES;
      tr.name = el.getAttribute('label') || 'Sous-titres';
      tr.language = el.getAttribute('srclang') || 'fr';
      info.tracks.push(tr);
      if (el === subPick) active.push(i + 1);
    }
    return active;
  }
  function castCurrent() {
    var s = castSession(), info, req, active;
    if (!s || !data || !data.hls || !window.chrome || !chrome.cast) return;
    info = new chrome.cast.media.MediaInfo(data.hls, 'application/x-mpegurl');
    info.streamType = chrome.cast.media.StreamType.BUFFERED;
    info.metadata = new chrome.cast.media.GenericMediaMetadata();
    info.metadata.title = document.title || 'Moviez';
    active = castTracks(info);
    req = new chrome.cast.media.LoadRequest(info);
    req.currentTime = Math.max(0, v.currentTime || savedResume() || 0);
    req.autoplay = true;
    if (active.length) req.activeTrackIds = active;
    s.loadMedia(req).then(function () {
      castEnded = false;
      root.setAttribute('data-casting', '1');
      var btn = $('castb'); if (btn) btn.classList.add('on');
      var air = $('onair'); if (air) air.hidden = false;
      try { v.pause(); } catch (e) {}
      state('playing');
      plEvent('Player2 Cast', { site: embedder });
      if (!castTick) castTick = setInterval(paintCastTime, 1000);
      paintCastTime();
    }, function () {
      leaveCast(0);
      say('La TV n’a pas pu lancer la lecture.', 4000);
    });
  }
  function ensureStream() {
    if (data && data.hls) return Promise.resolve(data);
    return getStream().then(function (d) {
      data = d;
      if (!started) { hideResume(); started = true; root.classList.add('started'); attach(d, savedResume() || 0, false); }
      return d;
    });
  }
  function openTop() {
    var href = location.href;
    if (!/[?&]cast=1(?:&|$)/.test(href)) href += (href.indexOf('?') >= 0 ? '&' : '?') + 'cast=1';
    if (!window.open(href, '_blank', 'noopener')) say('Autorisez les fenêtres pour diffuser sur la TV.', 4000);
  }
  function beginCast() {
    if (airplayOn && v.webkitShowPlaybackTargetPicker && !castSession()) {
      try { v.webkitShowPlaybackTargetPicker(); } catch (e) {}
      if (!started) start(true);
      return;
    }
    if (!(window.cast && cast.framework)) {
      if (v.webkitShowPlaybackTargetPicker) {
        try { v.webkitShowPlaybackTargetPicker(); } catch (e) {}
        if (!started) start(true);
        return;
      }
      if (inFrame() && chromeLike()) { openTop(); return; }
      say('Aucune TV trouvée sur ce réseau.', 4000);
      return;
    }
    var ctx = cast.framework.CastContext.getInstance();
    function load() { ensureStream().then(castCurrent, function () { say('Lecture impossible pour le moment. Réessayez dans quelques minutes.', 4000); }); }
    if (ctx.getCurrentSession()) { load(); return; }
    ctx.requestSession().then(load, function (err) {
      var code = err && err.code;
      if (code === 'cancel' || (chrome.cast && chrome.cast.ErrorCode && code === chrome.cast.ErrorCode.CANCEL)) return;
      say('Aucune TV trouvée sur ce réseau.', 4000);
    });
  }
  function onCastClick() {
    if (v.webkitCurrentPlaybackTargetIsWireless && v.webkitShowPlaybackTargetPicker) { v.webkitShowPlaybackTargetPicker(); return; }
    if (chromeCastOn() && castSession()) { var t = castAt || castPos(); leaveCast(t); try { castSession().endSession(true); } catch (e) {} return; }
    beginCast();
  }
  function setupCast() {
    v.addEventListener('webkitplaybacktargetavailabilitychanged', function (e) {
      airplayOn = e.availability === 'available';
      refreshCastBtn();
    });
    v.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', function () {
      var on = !!v.webkitCurrentPlaybackTargetIsWireless, air = $('onair'), btn = $('castb');
      if (air) air.hidden = !on && !chromeCastOn();
      if (btn) btn.classList.toggle('on', on || chromeCastOn());
    });
    if (chromeLike()) {
      window.__onGCastApiAvailable = function (loaded) {
        if (!loaded || !window.cast || !cast.framework || !window.chrome || !chrome.cast) return;
        try {
          var ctx = cast.framework.CastContext.getInstance();
          ctx.setOptions({
            receiverApplicationId: chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
            autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED
          });
          ctx.addEventListener(cast.framework.CastContextEventType.CAST_STATE_CHANGED, function () {
            refreshCastBtn();
            var st = ctx.getCastState();
            if (chromeCastOn() && st !== cast.framework.CastState.CONNECTED && st !== cast.framework.CastState.CONNECTING) leaveCast(castAt);
          });
          refreshCastBtn();
        } catch (e) {}
      };
      var tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
      document.head.appendChild(tag);
      if (inFrame()) setTimeout(function () { if (!window.cast) { frameCast = true; refreshCastBtn(); } }, 4000);
    }
    refreshCastBtn();
  }
  var auto = root.getAttribute('data-autoplay') === '1' && !/bot|crawl|spider|lighthouse/i.test(navigator.userAgent);
  setupCast();
  if (!auto && savedResume()) showResume(savedResume());
  if (auto) start(true);
  root.focus({ preventScroll: true });
})();
