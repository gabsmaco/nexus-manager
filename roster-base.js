/* NEXUS roster base: versioned rosters per season and region, with the evidence behind every entry.
   Requirement (CHATGPT-REVIEW 7356655205): a new career starts from confirmed, current rosters; rumours feed the
   market news and never become signings. Every entry carries a status:
     CONFIRMADO     official announcement or verifiable evidence (requires a source URL and publication date)
     REPORTADO      identified journalism (requires source name and URL)
     IMPRENSA       press source the owner declared trustworthy (2026-12-04, e.g. Luis Showtana): same weight as the
                    Leaguepedia for the starting roster, always labelled as press projection (requires source name + date)
     RUMOR          market talk; shown only as a labelled rumour
     NAO_VERIFICADO collected but not yet reviewed
   Only CONFIRMADO and IMPRENSA entries may shape a starting roster (roster-projection.js). Nothing here is invented: seasons stay empty until real,
   sourced entries are added by a reviewed update (CI sync or manual review), never by guessing.
   Pure logic, no DOM: loadable in Node tests and in the browser (window.NexusRosters). */
(function(root){
 'use strict';
 const STATUS=['CONFIRMADO','IMPRENSA','REPORTADO','RUMOR','NAO_VERIFICADO'];
 const SLOT=['titular','reserva','comissao','indefinido'];
 const DIRECTION=['entrada','saida'];
 const ROLE=['top','jungle','mid','adc','sup','coach','staff'];
 const DATE=/^\d{4}-\d{2}-\d{2}$/;
 // Data: filled only by reviewed updates. Shape documented in validate().
 const DATA=root.NEXUS_ROSTER_DATA||{schema:1,updatedAt:null,seasons:{}};
 const isUrl=u=>typeof u==='string'&&/^https:\/\/[^\s]+$/.test(u);
 // Returns a list of problems (empty = valid). Never throws on bad input.
 function validate(data){
  const out=[],d=data&&typeof data==='object'?data:null;
  if(!d)return ['dados ausentes'];
  if(d.schema!==1)out.push('schema desconhecido: '+d.schema);
  const seasons=d.seasons&&typeof d.seasons==='object'?d.seasons:null;if(!seasons)return out.concat('seasons ausente');
  for(const [key,season] of Object.entries(seasons)){
   if(!/^\d{4}$/.test(key))out.push(key+': chave de temporada deve ser o ano');
   const regions=season&&season.regions&&typeof season.regions==='object'?season.regions:null;if(!regions){out.push(key+': regions ausente');continue}
   for(const [region,r] of Object.entries(regions)){
    const entries=Array.isArray(r&&r.entries)?r.entries:null;if(!entries){out.push(`${key}/${region}: entries ausente`);continue}
    if(r.asOf!=null&&!DATE.test(r.asOf))out.push(`${key}/${region}: asOf inválido`);
    const seen=new Set();
    entries.forEach((e,i)=>{const at=`${key}/${region}#${i}`;
     if(!e||typeof e!=='object'){out.push(at+': entrada inválida');return}
     if(!e.team||typeof e.team!=='string')out.push(at+': team ausente');
     if(!e.player||typeof e.player!=='string')out.push(at+': player ausente');
     if(!ROLE.includes(e.role))out.push(at+': role inválido');
     if(!SLOT.includes(e.slot))out.push(at+': slot inválido');
     if(!STATUS.includes(e.status))out.push(at+': status inválido');
     if(e.slot==='indefinido'&&e.status==='CONFIRMADO')out.push(at+': CONFIRMADO exige titular, reserva ou comissão definidos');
     if(e.direction!=null&&!DIRECTION.includes(e.direction))out.push(at+': direção inválida');
     const src=e.source||{};
     if(e.status==='CONFIRMADO'&&(!isUrl(src.url)||!DATE.test(src.published||'')))out.push(at+': CONFIRMADO exige fonte (url https) e data de publicação');
     if(e.status==='IMPRENSA'&&(!src.name||!DATE.test(src.published||'')))out.push(at+': IMPRENSA exige nome da fonte e data');
     if(e.status==='REPORTADO'&&(!src.name||!isUrl(src.url)))out.push(at+': REPORTADO exige nome e url da fonte');
     if(e.effective!=null&&!DATE.test(e.effective))out.push(at+': data efetiva inválida');
     const k=e.status==='CONFIRMADO'?`${e.team}|${e.player}`:null;
     if(k){if(seen.has(k))out.push(at+': jogador confirmado duas vezes no mesmo time');seen.add(k)}
    });
   }
  }
  return out;
 }
 const entries=(season,region,data=DATA)=>{const r=data?.seasons?.[season]?.regions?.[region];return Array.isArray(r?.entries)?r.entries:[]};
 // Starting roster for a new career: confirmed entries only, grouped by team, latest publication wins.
 function confirmedRoster(season,region,data=DATA){
  const teams={};
  for(const e of entries(season,region,data).filter(e=>e&&e.status==='CONFIRMADO'&&e.direction!=='saida').sort((a,b)=>String(a.source?.published).localeCompare(String(b.source?.published)))){
   const t=teams[e.team]=teams[e.team]||{titular:{},reserva:[],comissao:[]};
   if(e.slot==='titular')t.titular[e.role]=e.player;else if(e.slot==='reserva')t.reserva.push(e.player);else t.comissao.push(e.player);
  }
  return teams;
 }
 // Market feed: everything that is not confirmed, always labelled with its status and source.
 const marketFeed=(season,region,data=DATA)=>entries(season,region,data).filter(e=>e&&e.status!=='CONFIRMADO').map(e=>({team:e.team,player:e.player,role:e.role,direction:e.direction||null,status:e.status,source:e.source||null}));
 // Coverage report for the homologation checklist: how far each region is from a confirmed starting five.
 function coverage(season,data=DATA){
  const regions=data?.seasons?.[season]?.regions||{};const out={};
  for(const region of Object.keys(regions)){const teams=confirmedRoster(season,region,data);
   out[region]={teams:Object.keys(teams).length,complete:Object.values(teams).filter(t=>['top','jungle','mid','adc','sup'].every(r=>t.titular[r])).length,pending:marketFeed(season,region,data).length}}
  return out;
 }
 root.NexusRosters={STATUS,SLOT,ROLE,DIRECTION,data:DATA,validate,entries,confirmedRoster,marketFeed,coverage};
})(typeof window!=='undefined'?window:globalThis);
