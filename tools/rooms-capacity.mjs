// Measured capacity of the authoritative rooms server PoC (beta-servidor-poc acceptance: "capacidade medida").
// Starts the server in this process on 127.0.0.1 (ephemeral port, in-memory SQLite, test authentication), then runs N
// pairs of test accounts CONCURRENTLY through the whole flow: login -> private room -> join by code -> both Pronto ->
// both play at the same time -> replay. Checks every room ends with exactly one executed result shared by both sides,
// and measures latency per step and total throughput. The per-address rate limit is raised ONLY for this measurement
// (one client address sends every request); the limit itself is covered by tests/rooms-server.test.mjs.
// Nothing is exposed, deployed or kept: the database lives in memory.
//   node tools/rooms-capacity.mjs [--pairs 10,25,50] [--write]   -> docs/dev/ROOMS-CAPACITY.md
import {writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import {loadEngine,openStore,createServer,grantCards} from '../server/rooms-server.mjs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const pct=(a,p)=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return Math.round(s[Math.min(s.length-1,Math.floor(p*s.length))])};
// The replay carries the shared presentation clock (server time at the moment of the request): two requests served at different instants,
// which happens when a busy inline server answers seconds apart, legitimately differ in `presentation` and in how much of `report`/`events`
// is revealed. Everything else (draft, minutes, winner, kills) must be identical, and the shorter timeline must be a prefix of the longer.
export function sameReplay(a,b){
 if(!a||!b)return false;const strip=x=>{const {presentation,report,events,...rest}=x;return JSON.stringify(rest)};
 if(strip(a)!==strip(b))return false;
 const prefix=(s,l)=>s.length<=l.length&&s.every((e,i)=>JSON.stringify(e)===JSON.stringify(l[i]));
 const ev=(x,y)=>{const p=x||[],q=y||[];return p.length<=q.length?prefix(p,q):prefix(q,p)};
 return ev(a.events,b.events)&&(JSON.stringify(a.report)===JSON.stringify(b.report)||(a.presentation&&b.presentation&&!(a.presentation.revealed&&b.presentation.revealed)));
}
export async function measure(pairs,{E,K}=loadEngine(),{pool=null}={}){
 const db=openStore(':memory:'),srv=createServer({db,E,K,testAuth:true,rate:{perMin:1e9,loginPerMin:1e9},pool});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port,lat={};
 const call=async(step,method,path,token,body)=>{const t=performance.now();const r=await fetch(base+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));(lat[step]||=[]).push(performance.now()-t);return {status:r.status,body:j}};
 const deck=(prefix,shift)=>K.ROLES.map((r,i)=>{const pool=E.D.players.filter(x=>x.role===r);const p=pool[(i+shift)%pool.length];return {uid:prefix+i,id:p.id,role:r,rating:70+i,rarity:'OURO'}});
 const squad=cs=>Object.fromEntries(cs.map(c=>[c.role,c.uid]));
 const errors=[];const t0=performance.now(),cpu0=process.cpuUsage();
 const one=async i=>{const a='cap'+i+'a',b='cap'+i+'b';
  const ta=(await call('login','POST','/api/test/login',null,{user:a,pin:'pin'+a})).body.token,tb=(await call('login','POST','/api/test/login',null,{user:b,pin:'pin'+b})).body.token;
  const da=deck(a+'-',i),dbk=deck(b+'-',i+5);grantCards(db,K,a,da,E);grantCards(db,K,b,dbk,E);
  const room=(await call('criar sala','POST','/api/rooms',ta,{visibility:'private'})).body.room;
  if(!room)throw new Error('sala não criada');
  const j=await call('entrar por código','POST','/api/rooms/join',tb,{code:room.code});if(j.status!==200)throw new Error('join '+j.status);
  await Promise.all([call('Pronto','POST',`/api/rooms/${room.id}/ready`,ta,{squad:squad(da)}),call('Pronto','POST',`/api/rooms/${room.id}/ready`,tb,{squad:squad(dbk)})]);
  const plays=await Promise.all([call('partida','POST',`/api/rooms/${room.id}/play`,ta,{}),call('partida','POST',`/api/rooms/${room.id}/play`,tb,{})]);
  if(!plays.every(p=>p.status===200))throw new Error('play '+plays.map(p=>p.status));
  if(plays.filter(p=>!p.body.repeated).length!==1)throw new Error('resultado executado '+plays.filter(p=>!p.body.repeated).length+' vezes');
  if(JSON.stringify(plays[0].body.room.result)!==JSON.stringify(plays[1].body.room.result))throw new Error('resultados divergentes');
  const [ra,rb]=await Promise.all([call('replay','GET',`/api/rooms/${room.id}/replay`,ta),call('replay','GET',`/api/rooms/${room.id}/replay`,tb)]);
  if(ra.status!==200||rb.status!==200||!sameReplay(ra.body,rb.body))throw new Error('replay divergente');};
 const done=await Promise.allSettled(Array.from({length:pairs},(_,i)=>one(i)));
 for(const d of done)if(d.status==='rejected')errors.push(String(d.reason?.message||d.reason)+(d.reason?.cause?' ('+(d.reason.cause.code||d.reason.cause.message)+')':''));
 const ms=performance.now()-t0;await new Promise(r=>srv.close(r));db.close();
 const steps=Object.fromEntries(Object.entries(lat).map(([k,v])=>[k,{n:v.length,p50:pct(v,.5),p95:pct(v,.95),max:Math.round(Math.max(...v))}]));
 return {pairs,ok:pairs-errors.length,errors:errors.slice(0,5),ms:Math.round(ms),matchesPerMin:Math.round((pairs-errors.length)/(ms/60000)),steps,rssMB:Math.round(process.memoryUsage().rss/2**20),cpuS:+((u=>(u.user+u.system)/1e6)(process.cpuUsage(cpu0))).toFixed(1)};
}
export function report(rows,host){
 const L=['# Capacidade medida do servidor de salas (PoC)','',`Gerado por \`node tools/rooms-capacity.mjs --write\` em ${host.day}. Máquina: ${host.cpu} · ${host.cores} núcleos · Node ${process.version} · ${host.platform}. Servidor no mesmo processo, 127.0.0.1, SQLite em memória, autenticação de TESTE local.`,
  '','Cada par percorre o fluxo inteiro **ao mesmo tempo que os outros pares**: login → sala privada → entrada por código → Pronto dos dois → os dois pedem a partida simultaneamente → replay. Critério: em toda sala a partida é executada **uma única vez** e os dois lados recebem o mesmo resultado e o mesmo replay.',
  '','| execução | pares simultâneos | concluídos | tempo total | partidas/min | partida p50 / p95 (ms) | Pronto p95 (ms) | RSS (MB) |','|---|---|---|---|---|---|---|---|'];
 for(const r of rows)L.push(`| ${r.mode||'em linha'} | ${r.pairs} | ${r.ok}/${r.pairs} | ${(r.ms/1000).toFixed(1)} s | ${r.matchesPerMin} | ${r.steps['partida']?.p50??'—'} / ${r.steps['partida']?.p95??'—'} | ${r.steps['Pronto']?.p95??'—'} | ${r.rssMB} |`);
 const errs=rows.flatMap(r=>r.errors.map(e=>`- ${r.pairs} pares: ${e}`));if(errs.length)L.push('','## Falhas',...errs);
 L.push('','## Leitura','- Medição local de laboratório, não promessa de produção: o mesmo processo gera a carga e serve, e o limite por endereço foi elevado só aqui (ele é testado em `tests/rooms-server.test.mjs`).',
  '- **Em linha** (`ROOMS_WORKERS=0`): a partida roda o motor no laço do servidor, uma de cada vez, e a latência cresce com a fila.',
  '- **Pool de workers** (`server/match-pool.mjs`): cada worker carrega o motor uma vez; o seed HMAC é calculado na thread principal e os dois jogadores compartilham uma computação por sala. A tabela compara as duas execuções na mesma máquina e na mesma carga.',
  '- Achado desta medição (2026-12-04): com o keep-alive padrão do Node (5 s), o laço ocupado por segundos fazia o servidor fechar conexões reaproveitadas pelo cliente (ECONNRESET a partir de 25 pares simultâneos). Corrigido com keepAliveTimeout de 65 s; o teste de capacidade passou a exigir zero falhas.',
  '- Escala real depende do provedor e da topologia, que seguem como decisão do titular.');
 return L.join('\n')+'\n';
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const i=process.argv.indexOf('--pairs'),list=(i>0?process.argv[i+1]:'10,25,50').split(',').map(Number).filter(n=>Number.isInteger(n)&&n>0&&n<=200);
 const eng=loadEngine(),rows=[];const {createPool,defaultSize}=await import('../server/match-pool.mjs');const size=defaultSize()||2;
 for(const n of list)for(const mode of ['em linha','pool']){const pool=mode==='pool'?createPool({size}):null;const r=await measure(n,eng,{pool});await pool?.close();r.mode=mode==='pool'?`pool (${size} workers)`:'em linha';rows.push(r);console.log(JSON.stringify({modo:r.mode,pares:n,ok:r.ok,ms:r.ms,porMin:r.matchesPerMin,partida:r.steps['partida'],cpuS:r.cpuS,rssMB:r.rssMB,erros:r.errors}))}
 const md=report(rows,{day:new Date().toISOString().slice(0,10),cpu:os.cpus()[0]?.model?.trim()||'?',cores:os.cpus().length,platform:os.platform()});
 if(process.argv.includes('--write')){writeFileSync(join(ROOT,'docs','dev','ROOMS-CAPACITY.md'),md);console.log('docs/dev/ROOMS-CAPACITY.md gravado')}
 if(rows.some(r=>r.ok!==r.pairs))process.exit(1);
}
