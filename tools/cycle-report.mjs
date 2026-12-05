// Light AWR/ASH-style cycle report (CHATGPT-REVIEW 7366044296), every 3 cycles:
//   node tools/cycle-report.mjs [--last 3] [--write]
// Real measurements only, from .cache/beats.jsonl (heartbeat), .cache/regress-history.jsonl (regress), docs/dev/queue.json
// and mem-guard. Tokens, quotas and context are reported as unavailable: this machine has no reliable source for them.
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('..',import.meta.url));
const lines=f=>existsSync(f)?readFileSync(f,'utf8').split('\n').filter(Boolean).flatMap(l=>{try{return [JSON.parse(l)]}catch{return []}}):[];
// Phases from consecutive beats of one cycle: time spent in each state until the next beat; 'ocioso'/'concluido' count as idle.
export function cycles(beats,last=3){
 const by=new Map();for(const b of beats)if(Number.isInteger(b.cycle))(by.get(b.cycle)||by.set(b.cycle,[]).get(b.cycle)).push(b);
 return [...by.keys()].sort((a,b)=>a-b).slice(-last).map(c=>{const bs=by.get(c).sort((a,b)=>a.at.localeCompare(b.at)),phases={};let active=0,idle=0;
  for(let i=0;i<bs.length-1;i++){const ms=Date.parse(bs[i+1].at)-Date.parse(bs[i].at);if(!(ms>=0))continue;phases[bs[i].state]=(phases[bs[i].state]||0)+ms;if(['ocioso','concluido'].includes(bs[i].state))idle+=ms;else active+=ms}
  return {cycle:c,from:bs[0].at,to:bs.at(-1).at,activeMs:active,idleMs:idle,phases,errors:bs.filter(b=>b.state==='erro').length,ended:bs.at(-1).state}})}
export function tests(hist,from,to){const h=hist.filter(x=>(!from||x.at>=from)&&(!to||x.at<=to)),miss=h.filter(x=>x.cache==='miss');
 return {runs:h.length,hits:h.filter(x=>x.cache==='hit').length,failures:h.filter(x=>x.ok===false).length,testMs:miss.reduce((s,x)=>s+(x.ms||0),0),avgMs:miss.length?Math.round(miss.reduce((s,x)=>s+(x.ms||0),0)/miss.length):null}}
export function deliveries(q,from,to){return (q?.tasks||[]).filter(t=>t.state==='feito'&&t.changedAt&&(!from||t.changedAt>=from)&&(!to||t.changedAt<=to)).map(t=>t.id)}
const min=ms=>(ms/60000).toFixed(1)+' min';
export function render(r){const L=[`# Relatório de ciclos (${r.at})`,'',`Fonte: heartbeat, histórico da regressão, fila e mem-guard (medições locais). Tokens, cotas e contexto: **indisponível** (sem fonte confiável nesta máquina).`,'',
 '| Ciclo | Início | Ativo | Ocioso | Fases | Erros | Fim |','|---|---|---|---|---|---|---|'];
 for(const c of r.cycles)L.push(`| ${c.cycle} | ${c.from.slice(0,16)} | ${min(c.activeMs)} | ${min(c.idleMs)} | ${Object.entries(c.phases).map(([k,v])=>k+' '+min(v)).join(', ')||'—'} | ${c.errors} | ${c.ended} |`);
 const t=r.tests;L.push('',`**Testes:** ${t.runs} execuções da regressão, ${t.hits} reaproveitadas pelo cache, ${t.failures} com falha; tempo de teste ${min(t.testMs)}${t.avgMs?` (média ${min(t.avgMs)} por execução completa)`:''}.`,
 `**Entregas aceitas na janela:** ${r.delivered.length?r.delivered.join(', '):'nenhuma registrada'}.`,`**Memória agora:** ${r.mem}.`,
 '','Limitações: leituras repetidas e retrabalho não são medidos automaticamente; metas do piloto são experimentais, sem garantia.');return L.join('\n')+'\n'}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const a=process.argv.slice(2),last=parseInt(a[a.indexOf('--last')+1],10)||3;
 const cs=cycles(lines(ROOT+'.cache/beats.jsonl'),last),from=cs[0]?.from,to=cs.at(-1)?.to;
 let mem='indisponível';try{const M=await import('./mem-guard.mjs');const c=M.check();mem=`${c.free} GB livres de ${c.total} GB, paginação ${c.pagesIn??"?"}/s`}catch{}
 try{const {statfsSync}=await import('node:fs'),s=statfsSync(ROOT);mem+=`; disco ${(s.bavail*s.bsize/2**30).toFixed(1)} GB livres`}catch{}
 const q=existsSync(ROOT+'docs/dev/queue.json')?JSON.parse(readFileSync(ROOT+'docs/dev/queue.json','utf8')):null;
 const out=render({at:new Date().toISOString(),cycles:cs,tests:tests(lines(ROOT+'.cache/regress-history.jsonl'),from,to),delivered:deliveries(q,from,to),mem});
 if(a.includes('--write'))writeFileSync(ROOT+'docs/dev/CYCLE-REPORT.md',out);console.log(out);
}
