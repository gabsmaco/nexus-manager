// AI balance report (plan 100, item O): REPORT ONLY, changes nothing. Plays N deterministic AI-vs-AI matches on the shared engine (E.squadMatch)
// with squads of real catalogue players at the SAME overall, so any imbalance comes from the engine, not from strength:
//   side bias (blue vs red), tactic exploitability (each tactic vs each), match length, kills, and which champions the draft picks most.
//   node tools/ai-balance.mjs [--n 200] [--md out.md]
import vm from 'node:vm';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),arg=n=>{const i=process.argv.indexOf(n);return i>0?process.argv[i+1]:null},N=Number(arg('--n')||200);
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(join(ROOT,f),'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js'])run(f);
const E=c.window.NexusEngine,R=['top','jungle','mid','adc','sup'],TACT=['balanced','aggressive','objectives','split','scaling'];
const fnv=str=>{let h=2166136261;for(const ch of String(str)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h>>>0};
const rngOf=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}};
const pools=Object.fromEntries(R.map(r=>[r,E.utPool([r]).sort((a,b)=>String(a.id).localeCompare(String(b.id)))]));
const squad=(seed,ovr,used)=>Object.fromEntries(R.map(r=>{let p,k=0;do{p=pools[r][fnv(seed+'|'+r+'|'+k++)%pools[r].length]}while(used.has(p.id));used.add(p.id);return [r,{...p,role:r,overall:ovr}]}));
const mean=a=>a.reduce((x,y)=>x+y,0)/(a.length||1),pct=(x,n)=>n?(100*x/n).toFixed(1)+'%':'-';
const wilson=(w,n)=>{if(!n)return'-';const z=1.96,p=w/n,d=1+z*z/n,ce=p+z*z/(2*n),ad=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n));return`${(100*(ce-ad)/d).toFixed(0)}-${(100*(ce+ad)/d).toFixed(0)}%`};
const lines=[];const out=s=>{console.log(s);lines.push(s)};
// 1) side bias, same overall, same tactic
let blue=0,mins=[],kills=[],champs={},err=0;
for(let i=0;i<N;i++){const used=new Set(),b=squad('ab|'+i+'|b',78,used),r=squad('ab|'+i+'|r',78,used);
 const g=E.squadMatch({blue:b,red:r,blueTactic:'balanced',redTactic:'balanced'},rngOf(fnv('ab|'+i)));if(g.error){err++;continue}
 if(g.win)blue++;mins.push(g.minutes);kills.push(g.kills+g.enemy);
 for(const side of ['blue','red'])for(const ch of Object.values(g.draft[side]||{}))champs[ch]=(champs[ch]||0)+1}
const played=N-err;
out(`## Relatório de equilíbrio da IA (item O): ${played} partidas IA × IA, mesmo overall (78), tática equilibrada\n`);
out(`- Lado azul vence: ${blue}/${played} = ${pct(blue,played)} (IC 95%: ${wilson(blue,played)}). Esperado sem viés: 50%.`);
out(`- Duração média: ${mean(mins).toFixed(1)} min (mín ${Math.min(...mins)}, máx ${Math.max(...mins)}). Abates por partida: ${mean(kills).toFixed(1)}.`);
const top=Object.entries(champs).sort((a,b)=>b[1]-a[1]),tot=top.reduce((a,x)=>a+x[1],0);
out(`- Campeões distintos escolhidos: ${top.length}. Os 5 mais escolhidos: ${top.slice(0,5).map(([k,v])=>`${k} ${pct(v,tot)}`).join(', ')} (de ${tot} escolhas).`);
// 2) tactic matrix (blue tactic row vs red tactic column), same overall; M matches each
const M=Math.max(20,Math.floor(N/5)),mat={};
for(const tb of TACT){mat[tb]={};for(const tr of TACT){let w=0,n=0;for(let i=0;i<M;i++){const used=new Set(),b=squad('tm|'+tb+tr+i+'|b',78,used),r=squad('tm|'+tb+tr+i+'|r',78,used);const g=E.squadMatch({blue:b,red:r,blueTactic:tb,redTactic:tr},rngOf(fnv('tm|'+tb+tr+i)));if(g.error)continue;n++;if(g.win)w++}mat[tb][tr]={w,n}}}
out(`\n### Táticas: vitória do azul (linha) contra o vermelho (coluna), ${M} partidas por célula\n`);
out('| azul \ vermelho | '+TACT.join(' | ')+' |');out('|---|'+TACT.map(()=>'---').join('|')+'|');
for(const tb of TACT)out(`| **${tb}** | `+TACT.map(tr=>pct(mat[tb][tr].w,mat[tb][tr].n)).join(' | ')+' |');
const avg=Object.fromEntries(TACT.map(t=>[t,mean(TACT.map(tr=>mat[t][tr].w/(mat[t][tr].n||1)))]));
const dom=Object.entries(avg).sort((a,b)=>b[1]-a[1]);
out(`\n- Média de vitória por tática do azul (contra todas): ${dom.map(([k,v])=>`${k} ${(100*v).toFixed(0)}%`).join(', ')}.`);
out(`- Maior vantagem média: **${dom[0][0]}** (${(100*dom[0][1]).toFixed(0)}%); menor: **${dom[dom.length-1][0]}** (${(100*dom[dom.length-1][1]).toFixed(0)}%). Diferença: ${(100*(dom[0][1]-dom[dom.length-1][1])).toFixed(0)} pontos.`);
// 3) mirror matches: both sides play the SAME tactic at the same overall, so any gap from 50% is a side bias of that tactic (more matches: the sharp test)
const MR=Math.max(100,Math.floor(N*1.5)),mir=[];
for(const tc of TACT){let w=0,n=0;for(let i=0;i<MR;i++){const used=new Set(),b=squad('mr|'+tc+i+'|b',78,used),r=squad('mr|'+tc+i+'|r',78,used);const g=E.squadMatch({blue:b,red:r,blueTactic:tc,redTactic:tc},rngOf(fnv('mr|'+tc+i)));if(g.error)continue;n++;if(g.win)w++}mir.push([tc,w,n])}
out('');out('### Espelho: mesma tática nos dois lados ('+MR+' partidas cada). Fora de 50% = viés de lado');out('');
out('| tática | azul vence | IC 95% | leitura |');out('|---|---|---|---|');
for(const [tc,w,n] of mir){const p=w/n,z=1.96*Math.sqrt(.25/n);out('| '+tc+' | '+pct(w,n)+' | '+wilson(w,n)+' | '+(Math.abs(p-.5)>z?'**viés de lado**':'sem viés detectável')+' |')}
out(`\n_Só relatório: nenhuma regra, peso ou dado foi alterado. Ruído esperado por célula com ${M} partidas: cerca de ±${(98/Math.sqrt(M)).toFixed(0)} pontos (IC 95%)._`);
if(arg('--md'))writeFileSync(arg('--md'),lines.join('\n')+'\n');
