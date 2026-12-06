const HOST='https://www.mugiwara-no-streaming.com';
const H={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36','Accept':'text/html,application/json;q=0.9,*/*;q=0.8','Accept-Language':'fr-FR,fr;q=0.9','Content-Type':'application/json','Referer':HOST+'/catalogue','Origin':HOST};
const base={orderBy:'note',filteredTypes:[],filteredCategories:[],filteredThemes:[],filteredLang:[],filteredAvailability:[],filteredStudios:[],filteredOrigines:[],onlyFavourite:false,onlyToWatchLater:false,input:'',status:'',favourites:[],toWatchLater:[]};
(async()=>{
 for (const extra of [{},{page:2},{offset:20},{limit:5}]) {
  const r=await fetch(HOST+'/api/catalogue-filters',{method:'POST',headers:H,body:JSON.stringify({...base,...extra})});
  const txt=await r.text();
  let j=null;try{j=JSON.parse(txt)}catch(e){}
  console.log(JSON.stringify(extra),'->',r.status,'len',j&&j.animes&&j.animes.length,'first',j&&j.animes&&j.animes[0]&&j.animes[0].anime,'pag',JSON.stringify(j&&j.pagination),'body',j?'' : txt.slice(0,120).replace(/\s+/g,' '));
  await new Promise(r=>setTimeout(r,2000));
 }
})();
