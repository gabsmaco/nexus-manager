// Fearless BO5 with a user who bans and picks at random: the draft must never run out of legal moves.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js'])run(f);
const E=ctx.window.NexusEngine,roleOf=new Map(ctx.window.NEXUS_DATA.champions.map(c=>[c.key,c.roles]));
const SERIES=+(process.env.NEXUS_DRAFT_SERIES||8);
const base=E.initial('paiN Gaming');if(E.lineup(base).length<5)E.autoLine(base);
let drafts=0,userSteps=0;
for(let n=0;n<SERIES;n++){
 const s=JSON.parse(JSON.stringify(base)),rng=seed(1000+n),pick=l=>l[Math.floor(rng()*l.length)];
 s.fearless=true;s.used=[];
 for(let g=0;g<5;g++){
  assert.equal(E.phaseStart(s,g%2?'red':'blue'),'',`série ${n} jogo ${g+1}`);
  let i=E.phaseInfo(s);
  while(!i.done){
   assert.ok(i.yourTurn,`série ${n} jogo ${g+1} passo ${i.step}: a IA parou sem jogada`);
   const moves=i.type==='ban'?i.available.map(k=>[k]):i.available.flatMap(k=>i.openRoles.filter(r=>roleOf.get(k).includes(r)).map(r=>[k,r]));
   assert.ok(moves.length,`série ${n} jogo ${g+1} passo ${i.step}: sem jogada legal`);
   const [key,role]=pick(moves);assert.equal(E.phaseAct(s,key,role),'');userSteps++;i=E.phaseInfo(s);
  }
  const keys=[...i.picks.blue,...i.picks.red].map(p=>p.key);
  assert.equal(keys.length,10);assert.ok(keys.every(k=>!s.used.includes(k)),'campeão repetido na série');
  s.used.push(...keys);s.phase=null;drafts++;
 }
}
console.log(`draft sob escolhas aleatórias ok: ${drafts} drafts Fearless, ${userSteps} decisões do usuário, sem travar`);
