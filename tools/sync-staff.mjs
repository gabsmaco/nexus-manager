// Staff collector (CI only, on request): node tools/sync-staff.mjs [--ref 2026] [--write]
// 1. Team list: CBLOL and CBLOL Academy of the reference year from Leaguepedia TournamentRosters (never guessed).
// 2. Staff RosterChanges (all dates) for at most 5 teams per run; 12 s between requests; no retry: a slow-down request
//    stops the run and nothing is written.
// 3. Events merged by id; people rebuilt (tools/staff-sync-lib.mjs); result must pass NexusStaff.validate().
import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs';
import vm from 'node:vm';
import {nextBatch,quoted} from './roster-sync-lib.mjs';
import {toEvent,buildPeople,emptyStaff,toStaffScript,fromStaffScript} from './staff-sync-lib.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
const ref=arg('ref','2026'),write=process.argv.includes('--write');
const API='https://lol.fandom.com/api.php',DELAY=12000,LIMIT=100,MAX_PAGES=10;
const UA='NEXUS-Manager/0.4.2 (https://github.com/gabsmaco/nexus-manager; staff research)';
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
const file=new URL('../staff-data.js',import.meta.url);
const data=existsSync(file)?fromStaffScript(readFileSync(file,'utf8')):emptyStaff();
const stamp=new Date().toISOString();
if(!data.meta.teams.length){
 // Separate queries: Cargo raised an internal exception on OR in the where clause (first CI run).
 const rows=[];for(const lg of ['CBLOL/','CBLOL Academy/'])rows.push(...await cargo('TournamentRosters','Team,OverviewPage',`OverviewPage LIKE ${quoted(lg+ref+'%')}`,'Team'));
 data.meta.teams=[...new Set(rows.map(r=>String(r.Team||'').trim()).filter(Boolean))].sort();
 if(!data.meta.teams.length)throw new Error('Nenhum time encontrado; nada foi gravado.');
}
const {batch,restart}=nextBatch(data.meta.teams,data.meta.attempted,5);
// Roles is a list field: a LIKE on it raised a Cargo exception (request 2). Query one team at a time since --since
// without a role filter; toEvent() keeps staff roles only.
const since=arg('since','2020-01-01');
const rows=[];for(const t of batch)rows.push(...await cargo('RosterChanges','Player,Date_Sort,Direction,Team,Roles,RosterChangeId',`Team=${quoted(t)} AND Date_Sort >= ${quoted(since)}`,'Date_Sort,RosterChangeId'));
let added=0;for(const ev of rows.map(toEvent).filter(Boolean)){if(!data.meta.events[ev.id])added++;data.meta.events[ev.id]=ev}
data.people=buildPeople(data.meta.events,data.reviewed);
data.meta.attempted=restart?batch:[...data.meta.attempted,...batch];data.updatedAt=stamp;
console.log(JSON.stringify({ref,teams:data.meta.teams.length,batch,rows:rows.length,newEvents:added,people:Object.keys(data.people).length,restart}));
const ctx=vm.createContext({});ctx.window=ctx;vm.runInContext(readFileSync(new URL('../staff-base.js',import.meta.url),'utf8'),ctx);
const problems=ctx.NexusStaff.validate(data);if(problems.length){console.error(problems.slice(0,10).join('\n'));throw new Error(problems.length+' problema(s) de validação; nada foi gravado.')}
if(write){const tmp=new URL('../staff-data.tmp',import.meta.url);writeFileSync(tmp,toStaffScript(data));renameSync(tmp,file)}
