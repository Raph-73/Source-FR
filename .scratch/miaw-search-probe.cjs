const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36';
(async () => {
  for (const q of ['bleach', 'the ark']) {
    const url = 'https://miaw.tv/api/search?q=' + encodeURIComponent(q);
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9', 'Referer': 'https://miaw.tv/' } });
    const text = await r.text();
    console.log(q, r.status, r.headers.get('content-type'), text.length);
    console.log(text.slice(0, 400));
    console.log('---');
  }
})();
