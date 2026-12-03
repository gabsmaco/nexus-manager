// CBLOL roster collector (CI only, manual dispatch): node tools/sync-rosters.mjs [--season 2027] [--write]
// 1. Reads the teams of the reference tournament from Leaguepedia (TournamentRosters, OverviewPage LIKE "CBLOL/<ref>%"), Showmatch pages are excluded (their teams are guests, not participants).
//    so the league composition is never guessed.
// 2. Collects RosterChanges since --since for at most 5 teams per run (12 s between requests, no retry: if
//    Leaguepedia asks to slow down the run stops and nothing is written).
// 3. Merges into roster-data.js as NAO_VERIFICADO (idempotent); reviewed entries are never downgraded.
import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs';
import vm from 'node:vm';
import {toEntry,merge,nextBatch,quoted,emptyData,toScript,fromScript} from './roster-sync-lib.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
const season=arg('season','2027'),ref=arg('ref','2026'),since=arg('since','2026-11-01'),region='Brazil',write=process.argv.includes('--write');
const API='https://lol.fandom.com/api.php',DELAY=12000,LIMIT=100,MAX_PAGES=4;
const UA='NEXUS-Manager/0.4.2 (https://github.com/gabsmaco/nexus-manager; roster research)';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function cargo(tables,fields,where,order){
 const out=[];
 for(let i=0;i<MAX_PAGES;i++){
  await sleep(DELAY);
  const q=new URLSearchParams({action:'cargoquery',format:'json',tables,fields,where,order_by:order,limit:String(LIMIT),offset:String(i*LIMIT),maxlag:'5'});
  const res=await fetch(API+'?'+q,{headers:{'User-Agent':UA}});
  if(res.status===429||res.status===503)throw new Error('Leaguepedia pediu pausa (HTTP '+res.status+'); nada foi gravado. Não repetir automaticamente.');
  const data=await res.json();
  if(['ratelimited','maxlag'].includes(data?.error?.code))throw new Error('Leaguepedia pediu pausa; nada foi gravado. Não repetir automaticamente.');
  if(data.error||!Array.isArray(data.cargoquery))throw new Error('Cargo: '+JSON.stringify(data.error||'resposta inválida'));
  const rows=data.cargoquery.map(r=>r.title);out.push(...rows);if(rows.length<LIMIT)return out;
 }
 throw new Error('Limite de páginas atingido; nada foi gravado.');
}
const file=new URL('../roster-data.js',import.meta.url);
const data=existsSync(file)?fromScript(readFileSync(file,'utf8')):emptyData();
data.meta=data.meta||{teams:{},attempted:{}};data.meta.teams=data.meta.teams||{};data.meta.attempted=data.meta.attempted||{};
const stamp=new Date().toISOString();
let teams=data.meta.teams[season];
if(!Array.isArray(teams)||!teams.length){
 const rows=await cargo('TournamentRosters','Team,OverviewPage',`OverviewPage LIKE ${quoted('CBLOL/'+ref+'%')}`,'Team');
 teams=[...new Set(rows.filter(r=>!/showmatch/i.test(String(r.OverviewPage||''))).map(r=>String(r.Team||'').trim()).filter(Boolean))].sort();
 if(!teams.length)throw new Error('Nenhum time encontrado para CBLOL/'+ref+'; nada foi gravado.');
 data.meta.teams[season]=teams;
}
const attempted=data.meta.attempted[season]||[];
const {batch,restart}=nextBatch(teams,attempted,5);
const rows=await cargo('RosterChanges','Player,Date_Sort,Direction,Team,RolesIngame,Roles,RosterChangeId',
 `Team IN (${batch.map(quoted).join(',')}) AND Date_Sort >= ${quoted(since)}`,'Date_Sort,RosterChangeId');
const incoming=rows.map(r=>toEntry(r,stamp)).filter(Boolean);
const s=data.seasons[season]=data.seasons[season]||{regions:{}};
const reg=s.regions[region]=s.regions[region]||{asOf:null,entries:[]};
reg.entries=merge(reg.entries,incoming);reg.asOf=stamp.slice(0,10);
data.meta.attempted[season]=restart?batch:[...attempted,...batch];
data.updatedAt=stamp;
console.log(JSON.stringify({season,ref,since,teams:teams.length,batch,rows:rows.length,entries:reg.entries.length,restart}));
// Never write data the app-side validator rejects.
const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../roster-base.js',import.meta.url),'utf8'),ctx);
const problems=ctx.NexusRosters.validate(data);if(problems.length){console.error(problems.slice(0,10).join('\n'));throw new Error(problems.length+' problema(s) de validação; nada foi gravado.')}
if(write){const tmp=new URL('../roster-data.tmp',import.meta.url);writeFileSync(tmp,toScript(data));renameSync(tmp,file)}
