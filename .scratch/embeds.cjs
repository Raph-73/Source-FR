const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
(async () => {
  for (const ep of [1, 2, 3]) {
    const r = await fetch(`https://vidzy.org/serie/100757/1/${ep}/vf`, { headers: { 'User-Agent': UA, Referer: 'https://cineregal.onl/' } });
    const t = await r.text();
    const m = t.match(/https:\/\/vidzy\.(?:cc|org|live)\/embed-[^"]+?\.html/);
    console.log('EP' + ep, r.status, m ? m[0] : '(none)');
  }
})();
