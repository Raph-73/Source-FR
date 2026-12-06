(function () {
  'use strict';
  var SITE = 'https://miaw.tv';
  var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
  var STREAM_HEADERS = { 'User-Agent': UA, 'Referer': SITE + '/' };
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function resolveUrl(base, rel) {
    if (/^https?:\/\//i.test(rel)) return rel;
    var b = String(base == null ? '' : base);
    if (rel.charAt(0) === '/') {
      var m = b.match(/^(https?:\/\/[^\/]+)/i);
      return m ? m[1] + rel : rel;
    }
    var cut = b.replace(/[?#].*$/, '');
    return cut.slice(0, cut.lastIndexOf('/') + 1) + rel;
  }
  globalThis.debugBlink = async function () {
    var w = await fetchv2(SITE + '/api/watch/series/47663?season=1&episode=1',
      { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': SITE + '/' }, 'GET', null, { timeoutMs: 10000 });
    var data = await w.json();
    var players = data && data.data && data.data.players || [];
    var blink = players.filter(function (p) { return p.entryId === 'blink:vf'; })[0];
    if (!blink) return 'no blink';
    var cur = blink.src, log = [];
    for (var i = 0; i < 6; i++) {
      if (/\.mp4(?:$|[?#])/i.test(cur)) { log.push('reached mp4: ' + cur.slice(0, 120)); break; }
      var res = await fetchv2(cur, STREAM_HEADERS, 'GET', null, { timeoutMs: 6000, followRedirects: false });
      var status = num(res && (res.status || res.statusCode));
      var headers = (res && res.headers) || {};
      log.push(status + ' ' + cur.slice(0, 90) + ' loc=' + String(headers.location || '').slice(0, 80));
      var loc = headers.location || '';
      if (status >= 300 && status < 400 && loc) { cur = resolveUrl(cur, String(loc)); continue; }
      var probe = await fetchv2(cur, { 'User-Agent': UA, 'Referer': SITE + '/', 'Range': 'bytes=0-1' }, 'GET', null, { timeoutMs: 6000, followRedirects: false });
      log.push('probe ' + num(probe && probe.status) + ' ct=' + String(((probe && probe.headers) || {})['content-type']));
      break;
    }
    log.push('final=' + cur.slice(0, 120) + ' isMp4=' + /\.mp4(?:$|[?#])/i.test(cur));
    try {
      var probe = await fetchv2(cur, { 'User-Agent': UA, 'Referer': SITE + '/', 'Range': 'bytes=0-1' }, 'GET', null, { timeoutMs: 6000, followRedirects: false });
      log.push('probe status=' + num(probe && probe.status) + ' ct=' + String(((probe && probe.headers) || {})['content-type']) + ' len=' + String(((probe && probe.body) || '').length));
    } catch (e) { log.push('probe threw: ' + e.message); }
    return log.join('\n');
  };
})();
