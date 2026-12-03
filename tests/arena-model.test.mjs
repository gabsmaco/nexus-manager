// DOM Arena replay fidelity (CHATGPT-REVIEW P1): exact respawn from the feed, K/D/A consistent with the
// scoreboard at every kill and after any seek, and matches decided by the 60-minute tiebreak never show
// a destroyed Nexus.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const ctx=vm.createContext({window:{},console});
const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','arena-model.js'])run(f);
const E=ctx.window.NexusEngine,AM=ctx.window.NexusArenaModel;
assert.ok(AM,'arena model loaded');
const clone=o=>JSON.parse(JSON.stringify(o));

let base=E.initial('paiN Gaming');E.autoLine(base);assert.ok(E.draft(base));
let games=0,capped=null,checkedKills=0;
for(let g=0;g<60;g++){
 const s=clone(base),r=E.simulate(s,false,seed(7100+g));assert.ok(!r.error,r.error);games++;
 const rep=r.report,feed=rep.feed,kills=feed.filter(e=>e.type==='kill');
 // Exact respawn: every kill carries the engine's own `ready`, and the model uses it.
 const D=AM.deaths(feed,rep.snapshots);
 for(const e of kills){
  assert.ok(Number.isFinite(e.ready)&&e.ready>e.t,'kill entry records exact respawn');
  assert.equal(e.ready-e.t,Math.min(60,12+e.level*2),'respawn follows level at the moment of death');
 }
 for(const list of D){for(const d of list)assert.ok(d.exact,'model uses the exact respawn');
  for(let k=1;k<list.length;k++)assert.ok(list[k].t>=list[k-1].until,'a dead player is never killed again before respawning');}
 for(const e of kills){
  assert.ok(AM.deadAt(D,1-e.side,e.victim,e.t+0.01),'victim dead right after the kill');
  assert.ok(!AM.deadAt(D,1-e.side,e.victim,e.ready),'victim alive at respawn');
  assert.ok(!AM.deadAt(D,e.side,e.killer,e.t),'killer alive at the kill');
 }
 // K/D/A at each kill instant agrees with the scoreboard (team kills = sum of player kills).
 const at=[...new Set(kills.map(e=>e.t))];
 for(const t of at){for(const side of [0,1]){
  const sum=[0,1,2,3,4].reduce((n,j)=>n+AM.kdaAt(feed,side,j,t).k,0);
  assert.equal(sum,AM.killsAt(feed,side,t),'HUD kills = scoreboard at '+t);
  const deaths=[0,1,2,3,4].reduce((n,j)=>n+AM.kdaAt(feed,side,j,t).d,0);
  assert.equal(deaths,AM.killsAt(feed,1-side,t),'HUD deaths = enemy score at '+t);
  checkedKills++;
 }}
 // Final line equals the engine's per-player totals.
 const end=AM.duration(r);
 for(const side of [0,1])for(let j=0;j<5;j++){const p=rep.players[side][j],q=AM.kdaAt(feed,side,j,end);
  assert.deepEqual([q.k,q.d,q.a],[p.kills,p.deaths,p.assists],'final K/D/A '+p.name);}
 assert.equal(AM.killsAt(feed,0,end),r.kills);assert.equal(AM.killsAt(feed,1,end),r.enemy);
 assert.ok(kills.every(e=>e.t<=end),'duration covers every kill');
 // Seek: values depend only on t, never on the order of queries.
 const ts=[end,0,end/2,end/3,end].map(Math.floor),first=ts.map(t=>JSON.stringify(AM.kdaAt(feed,0,2,t)));
 assert.deepEqual(ts.reverse().map(t=>JSON.stringify(AM.kdaAt(feed,0,2,t))).reverse(),first);
 const o=AM.outcome(r);
 if(rep.capped){capped=r;}
 else{assert.ok(o.nexusDestroyed&&/Nexus/.test(o.label));assert.equal(o.nexusHp[1-o.winner],0);}
 // Save round trip keeps the replay usable.
 assert.deepEqual(AM.deaths(clone(rep).feed,rep.snapshots),D);
}

// Tiebreak: a synthetic capped result (and a real one if the seeds produced it).
const synthetic={win:false,minutes:60,report:{capped:true,feed:[],snapshots:[{minute:60,structures:[{nexus:2200},{nexus:900}]}]}};
for(const r of [synthetic,capped].filter(Boolean)){
 const o=AM.outcome(r);
 assert.equal(o.capped,true);assert.equal(o.nexusDestroyed,false,'tiebreak never shows a fallen Nexus');
 assert.match(o.label,/desempate/);assert.ok(o.nexusHp.every(h=>h>0),'both Nexus standing after tiebreak');
}
assert.equal(AM.outcome(synthetic).winner,1);

// Old saved reports without `ready`: fall back to the snapshot level, flagged as not exact.
const legacy=AM.deaths([{type:'kill',m:3,t:200,side:0,killer:0,victim:2,assists:[]}],[{},{},{positions:[[],[{},{},{level:5}]]}]);
assert.deepEqual(clone(legacy[7]),[{t:200,until:222,exact:false}]);
assert.deepEqual(AM.deaths([{type:'kill',m:0,t:30,side:1,killer:0,victim:0,assists:[]}],[])[0][0].until,30+AM.legacyRespawn(null));
// Snapshot indexing is bounded.
assert.deepEqual(clone(AM.snapIndex(30,10)),[-1,-1,.5]);assert.deepEqual(clone(AM.snapIndex(99999,10).slice(0,2)),[9,9]);

// Item icon families: deterministic, every engine item name gets a family.
for(const n of ['Botas','Componente ofensivo','Item principal','Item avançado','Item final','Item situacional'])assert.ok(AM.itemKind(n),'family for '+n);
assert.equal(AM.itemKind('Botas'),'boots');assert.equal(AM.itemKind('Item situacional'),'shield');assert.equal(AM.itemKind(''),null);
assert.equal(AM.itemKind('Nome qualquer'),AM.itemKind('Nome qualquer'));
// Combat poses come only from kill events.
{const s2=clone(base),r=E.simulate(s2,false,seed(4242)),feed=r.report.feed,k=feed.find(e=>e.type==='kill');
 assert.equal(AM.actionAt(feed,k.side,k.killer,k.t),'attack','killer attacks at the kill');
 for(const j of k.assists)assert.equal(AM.actionAt(feed,k.side,j,k.t),'attack','assist attacks');
 assert.equal(AM.actionAt(feed,1-k.side,k.victim,k.t-.5),'hit','victim is hit before falling');
 // Outside every kill window nobody is in combat.
 const times=feed.filter(e=>e.type==='kill').map(e=>e.t);const quiet=[...Array(AM.duration(r)).keys()].find(t=>times.every(x=>Math.abs(x-t)>2));
 if(quiet!==undefined)for(const i of [0,1])for(let j=0;j<5;j++)assert.equal(AM.actionAt(feed,i,j,quiet),null,'no pose without an event');}

console.log(`arena-model: ${games} partidas, ${checkedKills} verificações de placar, desempate ${capped?'real e sintético':'sintético'} ok`);

// V5 pilot: broadcast timeline markers only from real events; fights merge; falls belong to the team that destroyed them
{const AM=ctx.window.NexusArenaModel||ctx.NexusArenaModel;
 const ev=[{type:'kill',side:0,t:100},{type:'kill',side:0,t:110},{type:'kill',side:0,t:125},{type:'kill',side:1,t:112},{type:'kill',side:0,t:400},
  {type:'text',t:630,text:'Dragão · Vermelho'},{type:'text',t:1230,text:'Barão · Azul'},{type:'text',t:1290,text:'Dragão Ancião · Azul'},{type:'text',t:500,text:'Luta no rio'}];
 const tl=AM.timeline(ev,[{t:770,side:1,z:'mid',kind:'tower'},{t:5000,side:0,z:'top',kind:'tower'}],1800);
 assert.equal(tl.map(x=>x.kind+x.side).join(),'kill0,kill1,kill0,dragon1,tower0,baron0,elder0');
 assert.equal(tl[0].n,3);assert.equal(tl[0].label,'Azul: 3 abates');assert.equal(tl[0].pct,5.6);assert.ok(!('end' in tl[0]));
 assert.match(tl[4].label,/^Torre do meio · Azul derruba$/);
 assert.equal(AM.timeline([],[],0).length,0);
 {const dense=AM.timeline([0,1,2,3,4,5].map(k=>({type:'text',t:600+k*5,text:k%2?'Dragão · Azul':'Barão · Vermelho'})),[],1800);
  assert.equal(dense.map(x=>x.row).join(),'0,1,2,0,1,2','close markers stack instead of hiding');
  assert.equal(AM.timeline([{type:'text',t:100,text:'Barão · Azul'},{type:'text',t:900,text:'Barão · Azul'}],[],1800).map(x=>x.row).join(),'0,0');}assert.ok(tl.every(x=>x.pct>=0&&x.pct<=100));
 console.log('arena timeline ok')}

// V5 pilot: scoreboard from the snapshot and the engine log only
{const AM=ctx.window.NexusArenaModel||ctx.NexusArenaModel;
 const lane=(t,i)=>({towers:t,inhibitor:i});
 const snap={positions:[[{gold:3000},{gold:2000}],[{gold:4500}]],structures:[{lanes:{top:lane([0,1000,1000],1000),mid:lane([1000,1000,1000],1000),bot:lane([1000,1000,1000],1000)}},{lanes:{top:lane([0,0,0],0),mid:lane([0,1000,1000],1000),bot:lane([1000,1000,1000],1000)}}],
  buffs:[{dragonStacks:2,soul:false,baronUntil:24,elderUntil:0},{dragonStacks:4,soul:true,baronUntil:0,elderUntil:31}]};
 const ev=[{type:'text',t:1230,text:'Barão · Azul'},{type:'text',t:1700,text:'Barão · Vermelho'},{type:'text',t:1500,text:'Dragão Ancião · Vermelho'}];
 const sc=AM.scoreAt(snap,ev,1290);
 assert.equal(sc.gold.join(),'5000,4500');assert.equal(sc.lead,500);
 assert.equal(sc.towers.join(),'4,1','blue destroyed 4 red towers, red destroyed 1 blue tower');assert.equal(sc.inhibsDown.join(),'1,0');assert.equal(sc.inhibs.join(),'0,0','no inhibitor line in the log yet');
 assert.equal(sc.drakes.join(),'2,4');assert.equal(sc.soul.join(),'false,true');
 assert.equal(sc.barons.join(),'1,0','future baron not counted yet');assert.equal(sc.elders.join(),'0,0');
 assert.equal(sc.baronLeft.join(),'150,0');assert.equal(sc.elderLeft.join(),'0,570');
 const z=AM.scoreAt(null,[],0);assert.equal(z.gold.join(),'0,0');assert.equal(z.lead,0);
 console.log('arena scoreboard ok')}

// scoreAt boundaries (7386915317): buff timer before / exactly at / after expiry (engine minutes vs clock seconds), rewind
// after a future objective, repeated seek without accumulation, unknown labels ignored, inhibitor history vs down now
{const AM=ctx.window.NexusArenaModel||ctx.NexusArenaModel;const snap={buffs:[{baronUntil:24},{elderUntil:30}]};
 assert.equal(AM.scoreAt(snap,[],23*60).baronLeft[0],60);assert.equal(AM.scoreAt(snap,[],24*60).baronLeft[0],0,'exactly at expiry');
 assert.equal(AM.scoreAt(snap,[],24*60+1).baronLeft[0],0,'clamped after expiry');assert.equal(AM.scoreAt(snap,[],29*60+59.6).elderLeft[1],0,'rounds to 0 at the edge');
 const ev=[{type:'text',t:600,text:'Inibidor mid · Azul'},{type:'text',t:900,text:'Inibidor restaurado · Vermelho mid'},{type:'text',t:1000,text:'Inibidor mid · Azul'},{type:'text',t:1200,text:'Barão · Vermelho'},
  {type:'text',t:700,text:'Barão roubado · Azul?'},{type:'text',t:800,text:'Dragão · Roxo'},{type:'kill',side:0,t:650}];
 const late=AM.scoreAt({},ev,1300),early=AM.scoreAt({},ev,700);
 assert.equal(late.inhibs.join(),'2,0');assert.equal(late.barons.join(),'0,1');
 assert.equal(early.inhibs.join(),'1,0','rewind: only lines up to t');assert.equal(early.barons.join(),'0,0','future baron hidden after rewind');
 assert.equal(JSON.stringify(AM.scoreAt({},ev,1300)),JSON.stringify(late),'repeated seek: same answer, nothing accumulates');
 assert.equal(AM.objectiveOf('Barão roubado · Azul?'),null);assert.equal(AM.objectiveOf('Dragão · Roxo'),null);assert.equal(AM.objectiveOf(undefined),null);
 assert.equal(JSON.stringify(AM.objectiveOf('Inibidor restaurado · Vermelho mid')),JSON.stringify({kind:'inhibBack',name:'Inibidor restaurado',side:1}));
 console.log('arena scoreboard boundaries ok')}

// timeline jump with a simulated clock (7384165240): finished -> paused at t-4; playing keeps playing; clamp; invalid ignored;
// repeating the same jump gives the same state
{const AM=ctx.window.NexusArenaModel||ctx.NexusArenaModel,J=(...a)=>JSON.stringify(AM.jumpTo(...a));
 assert.equal(J(1507,{clock:2280,duration:2280,playing:false}),JSON.stringify({clock:1503,playing:false,done:false}),'finished replay: paused exactly 4 s before');
 assert.equal(J(1507,{clock:2280,duration:2280,playing:true}),JSON.stringify({clock:1503,playing:false,done:false}),'a finished replay never resumes by itself');
 assert.equal(J(900,{clock:300,duration:2280,playing:true}),JSON.stringify({clock:896,playing:true,done:false}),'playing keeps playing');
 assert.equal(J(2,{clock:300,duration:2280}),JSON.stringify({clock:0,playing:false,done:false}),'clamped at 0');
 assert.equal(J(9999,{clock:0,duration:2280}),JSON.stringify({clock:2280,playing:false,done:true}),'clamped at the end');
 assert.equal(J('1230',{clock:10,duration:1860}),JSON.stringify({clock:1226,playing:false,done:false}),'dataset strings are numbers');
 for(const bad of ['abc',NaN,undefined,Infinity])assert.equal(AM.jumpTo(bad,{duration:100}),null);
 const s1=AM.jumpTo(700,{clock:1000,duration:2000,playing:false}),s2=AM.jumpTo(700,{...s1,duration:2000});assert.equal(JSON.stringify(s1),JSON.stringify(s2),'same jump twice: same state');
 console.log('arena jump ok')}
