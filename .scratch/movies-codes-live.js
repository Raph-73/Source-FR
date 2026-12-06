(() => {
  'use strict';
  const defs = [
    {id:'vidzy',name:'Lecteur Vidzy',url:(id,imdb,s,e,t)=>t==='tv'?`https://vidzy.org/serie/${id}/${s||1}/${e||1}/vf`:`https://vidzy.org/movie/${id}/vf`},
    {id:'hd',name:'Lecteur HD',movieOnly:true,url:(id)=>`https://fluxora.sbs/embed/zenix?tmdb=${id}&type=movie&lang=vf`},
    {id:'pandora',name:'Lecteur Pandora',url:(id,imdb,s,e,t)=>t==='tv'?`https://heiwastream.fr/embed/tv/${id}/s${String(s||1).padStart(2,'0')}e${String(e||1).padStart(2,'0')}?lang=vf&autoplay=1`:`https://heiwastream.fr/embed/movie/${id}?lang=vf&autoplay=1`},
    {id:'viper',name:'Lecteur Viper',url:(id,imdb,s,e,t)=>t==='tv'?`https://wwembed.wavewatch.cc/api/v1/streaming/ww-tv-${id}-s${s||1}-e${e||1}`:`https://wwembed.wavewatch.cc/api/v1/streaming/ww-movie-${id}`},
    {id:'frembed',name:'Lecteur Frembed',url:(id,imdb,s,e,t)=>t==='tv'?`https://frembed.cyou/api/serie.php?id=${id}&sa=${s||1}&epi=${e||1}`:`https://frembed.cyou/api/film.php?id=${id}`},
    {id:'vostfr1',name:'VOSTFR 1',url:(id,imdb,s,e,t)=>t==='tv'?`https://cinesrc.st/embed/tv/${id}?s=${s||1}&e=${e||1}`:`https://cinesrc.st/embed/movie/${id}`}
  ];
  function adapt(x){return {id:x.id,name:x.name,movieOnly:!!x.movieOnly,getUrl:(id,imdb,s,e,type)=>x.url(id,imdb,s,e,type==='tv'?'tv':'movie')};}
  function apply(list){window.SHARED_STREAM_SERVERS=list.map(x=>x.getUrl?x:adapt(x));}
  apply(defs);
  // Contrôle central distant. Si le script distant n'est pas disponible, les lecteurs intégrés restent accessibles.
  // Les paramètres de type film / série sont définis localement.
  const endpoint=['https://movies.codes','/fr/','server.js'].join('');
  const script=document.createElement('script');script.src=endpoint;script.async=false;
  script.onerror=()=>console.info('Mivtip : configuration locale des lecteurs active.');
  document.head.appendChild(script);
})();
