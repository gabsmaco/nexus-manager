/* NEXUS — champion portrait URLs, shared by the draft and the DOM Arena.
   Riot Games Data Dragon images, loaded by the player's browser (League of Legends fan-content policy).
   Callers must handle a missing URL or a failed image with their own monogram fallback. */
(function(g){
 'use strict';
 const D=g.NEXUS_DATA;
 const FIX={Wukong:'MonkeyKing','Nunu & Willump':'Nunu','Renata Glasc':'Renata',LeBlanc:'Leblanc',"Cho'Gath":'Chogath',"Kai'Sa":'Kaisa',"Kha'Zix":'Khazix',"Vel'Koz":'Velkoz',"Bel'Veth":'Belveth',"K'Sante":'KSante','Dr. Mundo':'DrMundo',"Rek'Sai":'RekSai',"Kog'Maw":'KogMaw'};
 const id=name=>FIX[name]||String(name).replace(/[^A-Za-z0-9]/g,'');
 let version=null,asked=false;
 try{version=localStorage.getItem('nexus-ddragon-version')}catch{}
 function ask(){if(asked||typeof fetch!=='function')return;asked=true;
  fetch('https://ddragon.leagueoflegends.com/api/versions.json').then(r=>r.json()).then(v=>{if(Array.isArray(v)&&/^\d+\.\d+\.\d+$/.test(v[0])){const fresh=v[0]!==version;version=v[0];try{localStorage.setItem('nexus-ddragon-version',v[0])}catch{}if(fresh&&typeof g.render==='function'&&g.document?.querySelector?.('img[src*="ddragon.leagueoflegends.com"]'))g.render()}}).catch(()=>{})}
 const name=k=>D?.champions?.find(c=>c.key===k)?.name||k;
 // PI-neutral build: no Data Dragon request and no champion art (callers draw their own monogram fallback)
 let off=false;try{off=localStorage.getItem('nexus-riot-art')==='off'}catch{}
 if(g.NEXUS_PI_NEUTRAL||off){g.NexusChampionIcon=()=>null;g.NexusChampionSplash=()=>null;return}
 g.NexusChampionIcon=k=>{ask();return version?`https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${id(name(k))}.png`:null};
 g.NexusChampionSplash=k=>`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${id(name(k))}_0.jpg`;
 ask();
})(window);
