/* CineRegal shared video-player manager. The only configuration lives at movies.codes/fr/server.js.
 * Start after document load so an unreachable third-party script cannot keep Chrome tab loading.
 * Keep a bounded readiness promise; movie player UI uses live server list when it arrives.
 */
(() => {
  'use strict';
  window.SHARED_STREAM_SERVERS = Array.isArray(window.SHARED_STREAM_SERVERS)
    ? window.SHARED_STREAM_SERVERS : [];

  let resolveReady;
  let started = false;
  let settled = false;
  window.CINEREGAL_PLAYERS_READY = new Promise(resolve => { resolveReady = resolve; });
  const settle = ok => {
    if (settled) return;
    settled = true;
    resolveReady(ok);
  };

  function begin() {
    if (started) return;
    started = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = ['https://movies.codes', '/fr/server.js'].join('');
    const timeout = setTimeout(() => settle(false), 5000);
    script.onload = () => {
      clearTimeout(timeout);
      settle(true);
      window.dispatchEvent(new Event('cineregal:players-ready'));
    };
    script.onerror = () => {
      clearTimeout(timeout);
      settle(false);
    };
    document.head.appendChild(script);
  }

  // Remote script never participates in initial document load.
  if (document.readyState === 'complete') {
    setTimeout(begin, 0);
  } else {
    window.addEventListener('load', () => setTimeout(begin, 0), { once: true });
  }
})();
