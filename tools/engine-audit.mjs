// Match engine audit (owner's test of 08/12: "verifique se o motor e a lógica está correta"). Plays many matches with
// fixed seeds on the real base and checks what must always hold, then prints how the scores are distributed.
//   node tools/engine-audit.mjs [matches]
import vm from 'node:vm';import {readFileSync} from 'node:fs';import {join,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
export function load(){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(join(ROOT,f),'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','staff.js','transfer-talks.js','sim-long.js'])run(f);
 return ctx.window.NexusEngine;
}
const seed=n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
const sum=a=>a.reduce((x,y)=>x+y,0);
// what must hold in any match, whoever wins
export function problems(r){
 const bad=[],R=r.report,say=t=>bad.push(t),sides=[R.blue,R.red];
 if(r.kills!==R.blue.kills&&r.kills!==R.red.kills)say('placar não bate com o relatório: '+r.kills+'×'+r.enemy);
 R.players.forEach((team,i)=>{const mine=sides[i],other=sides[1-i];
  if(team.length!==5)say('time sem 5 jogadores');
  const k=sum(team.map(p=>p.kills)),d=sum(team.map(p=>p.deaths));
  if(k!==mine.kills)say(`abates dos jogadores (${k}) ≠ do time (${mine.kills})`);
  if(d!==other.kills)say(`mortes (${d}) ≠ abates do adversário (${other.kills})`);
  for(const p of team){if(p.assists>mine.kills)say('assistências acima dos abates do time');if(p.level>18||p.level<1)say('nível fora de 1 a 18: '+p.level);if([p.kills,p.deaths,p.assists,p.gold].some(x=>x<0||!Number.isFinite(x)))say('número inválido em jogador')}
  if(mine.towers>11)say('mais de 11 torres: '+mine.towers);
 });
 for(let i=1;i<R.snapshots.length;i++){const a=R.snapshots[i-1],b=R.snapshots[i];
  if(b.blue<a.blue||b.red<a.red){say('ouro diminuiu no minuto '+b.minute);break}
  if(b.kills[0]<a.kills[0]||b.kills[1]<a.kills[1]){say('abates diminuíram no minuto '+b.minute);break}}
 const champs=R.players.flat().map(p=>p.champion||p.champ).filter(Boolean);
 if(champs.length===10&&new Set(champs).size!==10)say('campeão repetido na partida');
 return bad;
}
export function audit(E,matches=300){
 // preparing a career is the slow part: stop as soon as there are enough clubs with five players
 const clubs=[],want=Math.min(12,matches);for(const t of E.D.teams){const s=E.initial(t.id);E.autoLine(s);if(Object.keys(s.lineup).length===5)clubs.push(t.id);if(clubs.length>=want)break}
 const found=new Map(),rows=[];let played=0;
 for(let i=0;played<matches&&i<matches*2;i++){
  const s=E.initial(clubs[i%clubs.length]);E.autoLine(s);if(!E.draft(s))continue;const r=E.simulate(s,false,seed(1000+i*7919));if(r.error)continue;played++;
  for(const p of problems(r)){const key=p.replace(/\d+/g,'N');const f=found.get(key)||{n:0,example:p};f.n++;found.set(key,f)}
  // r.kills is the managed team's score
  rows.push({win:r.win,prob:r.prob,own:r.kills,enemy:r.enemy,minutes:r.minutes,capped:!!r.report.capped});
 }
 return {played,found:[...found.values()],rows};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const E=load(),A=audit(E,Number(process.argv[2])||300),n=A.played,pct=f=>(100*A.rows.filter(f).length/n).toFixed(1)+'%';
 console.log('partidas:',n);console.log('violações:',A.found.length?A.found.map(f=>f.n+'× '+f.example).join('\n  '):'nenhuma');
 console.log('vitórias:',pct(r=>r.win),'· previsão média:',(sum(A.rows.map(r=>r.prob))/n).toFixed(1)+'%');
 for(const [a,b] of [[0,35],[35,45],[45,55],[55,65],[65,101]]){const g=A.rows.filter(r=>r.prob>=a&&r.prob<b);if(g.length)console.log(`  previsão ${a}-${Math.min(b,100)}%: venceu ${(100*g.filter(r=>r.win).length/g.length).toFixed(0)}% (${g.length} partidas)`)}
 const diff=A.rows.map(r=>Math.abs(r.own-r.enemy)).sort((a,b)=>a-b),q=p=>diff[Math.floor((diff.length-1)*p)];
 console.log('diferença de abates: mediana',q(.5),'· 90%',q(.9),'· máxima',q(1));
 console.log('vencedor com menos abates:',pct(r=>r.win?r.own<r.enemy:r.enemy<r.own),'· goleadas (perdedor com até 3):',pct(r=>Math.min(r.own,r.enemy)<=3));
 console.log('duração: média',(sum(A.rows.map(r=>r.minutes))/n).toFixed(1),'min · menor',Math.min(...A.rows.map(r=>r.minutes)),'· maior',Math.max(...A.rows.map(r=>r.minutes)),'· no limite',pct(r=>r.capped));
}
