// Career stress (CHATGPT-REVIEW 7418150333 item 3; queue motor-stress-temporadas): several seasons over seeds and clubs,
// checking league-wide invariants after every season and measuring distributions. Nothing is tuned here: a broken
// invariant is reported with its seed so it can be reproduced. Heavy runs are manual and sequential (mem-guard):
//   node tools/career-stress.mjs [--clubs LOUD,paiN Gaming] [--seeds 3] [--years 3]   -> .cache/career-stress.json
import vm from 'node:vm';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {join,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
export const seedRng=n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
export function loadEngine(){const ctx=vm.createContext({window:{},console:{log(){},warn(){},error(){}}});const run=f=>vm.runInContext(readFileSync(join(ROOT,f),'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 // same engine-side files and order as index.html (league-base.js decides the real league; without it the engine
 // falls back to the first 7 eligible clubs of the region, which is NOT what the game plays)
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','team-org-data.js','league-base.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','sim-long.js'])run(f);
 const E=ctx.window.NexusEngine;E.__ids=(ctx.window.NEXUS_DATA.players||[]).map(p=>p.id);return E}
// invariants of one career state; returns the list of violations (empty = consistent) and the measured metrics
export const lineupIds=L=>(L||[]).map(x=>Array.isArray(x)?(x[1]?.id??x[1]):x&&typeof x==='object'?x.id:x);
export function check(a,{lineup=null,clubSize=null}={}){const v=[],c=a.career||{},own=c.ownership||{},teams=a.season?.teams||[];
 if(new Set(a.roster).size!==a.roster.length)v.push('jogador repetido no elenco');
 for(const id of a.roster||[]){const k=c.contracts?.[id];if(!k||!Number.isFinite(k.until)||!(k.weekly>=0))v.push('contrato inválido: '+id);
  if(own[id]&&own[id]!==a.team)v.push(`jogador ${id} no elenco e também em ${own[id]}`)}
 if(lineup){const L=lineupIds(lineup);if(L.length!==5||new Set(L).size!==5)v.push('escalação sem 5 jogadores distintos');for(const id of L)if(!a.roster.includes(id))v.push('escalado fora do elenco: '+id)}
 if(!Number.isFinite(a.money))v.push('dinheiro não numérico');if(!(Number.isFinite(c.debt??0)&&(c.debt??0)>=0))v.push('dívida inválida');
 const tt=Object.keys(a.season?.table||{});if(tt.length&&(tt.length!==teams.length||teams.some(t=>!tt.includes(t))))v.push('tabela com times diferentes da liga');
 for(const [t,r] of Object.entries(a.season?.table||{}))if(!(Number.isInteger(r.wins)&&r.wins>=0&&Number.isInteger(r.losses)&&r.losses>=0))v.push('linha inválida na tabela: '+t);
 for(const [id,club] of Object.entries(own))if(typeof club!=='string'||!club)v.push('dono inválido para '+id);
 const per=clubSize||{};if(!clubSize)for(const club of Object.values(own))per[club]=(per[club]||0)+1;const ai=teams.filter(t=>t!==a.team).map(t=>per[t]||0);
 const kb=Math.round(JSON.stringify(a).length/1024);if(kb>=900)v.push('save acima de 900 KB: '+kb);
 return {violations:v,metrics:{league:a.season?.league?.name||null,tier:a.season?.league?.tier??null,teams:teams.length,money:a.money,roster:a.roster.length,wins:a.wins,losses:a.losses,saveKB:kb,aiRosterMin:ai.length?Math.min(...ai):null,aiRosterMax:ai.length?Math.max(...ai):null,aiShort:ai.filter(n=>n<5).length}}}
export function runCareer(E,{club,seed,years}){let a=E.initial(club);if(!a||a.error)return {club,seed,error:'clube indisponível'};
 E.autoLine(a);E.delegate(a,'training','staff');E.delegate(a,'lineup','staff');for(const k of ['choices','sponsor','playoffs','seasonEnd'])E.setStop(a,k,false);
 const seasons=[],rng=seedRng(seed),t0=Date.now();
 for(let y=0;y<years;y++){const out=E.advance(a,{mode:'years',years:1},rng);const size={};for(const id of E.__ids||[]){const c=E.clubOf(a,id);if(c)size[c]=(size[c]||0)+1}const r=check(a,{lineup:E.lineup(a),clubSize:E.__ids?size:null});seasons.push({season:y+1,stopped:out.stopped,played:out.played,...r})}
 return {club,seed,years,ms:Date.now()-t0,seasons,ok:seasons.every(s=>!s.violations.length)}}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
 const clubs=arg('--clubs','LOUD,paiN Gaming,FURIA').split(','),seeds=+arg('--seeds','2'),years=+arg('--years','3');
 const E=loadEngine(),runs=[];for(const club of clubs)for(let s=1;s<=seeds;s++){const r=runCareer(E,{club,seed:1000+s,years});runs.push(r);
  console.log(`${club} seed ${1000+s}: ${r.error||((r.ok?'ok':'VIOLAÇÕES')+' · '+(r.ms/1000).toFixed(0)+' s · '+r.seasons.map(x=>x.metrics.wins+'-'+x.metrics.losses).join(' / '))}`);
  for(const x of r.seasons||[])for(const m of x.violations)console.log('   temporada '+x.season+': '+m)}
 const out={at:new Date().toISOString(),clubs,seeds,years,ok:runs.every(r=>r.ok||r.error),runs};mkdirSync(join(ROOT,'.cache'),{recursive:true});writeFileSync(join(ROOT,'.cache','career-stress.json'),JSON.stringify(out,null,1));
 console.log(out.ok?'career-stress: invariantes ok em todas as temporadas':'career-stress: há violações (ver acima e .cache/career-stress.json)');process.exit(out.ok?0:1)}
