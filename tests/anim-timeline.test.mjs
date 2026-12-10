// DOM ANIMATION ENGINE, timeline layer (owner mission P1 2026-12-04): every animation comes from the engine report,
// deterministic, no Math.random; the clip names of real models map to our actions; no model -> original figure.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});
for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-cup.js','arena-model.js','anim-timeline.js'])vm.runInContext(readFileSync(f,'utf8'),c);
const W=c.window,E=W.NexusEngine,A=W.NexusAnim,R=['top','jungle','mid','adc','sup'];
const s=E.initial('LOUD');s.cards=R.map((r,i)=>({uid:'u'+i,id:E.D.players.find(p=>p.team==='T1'&&p.role===r).id,rating:80,rarity:'OURO'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'u'+i]));
const game=W.DomUtCup.start(s).game,rep=game.report,kills=rep.feed.filter(e=>e.type==='kill');
assert.ok(kills.length>0,'the sample match has kills');
// no randomness anywhere in the timeline
const VM_MATH=vm.runInContext('Math',c),rnd=VM_MATH.random;VM_MATH.random=()=>{throw new Error('Math.random usado na linha do tempo')};
const T=A.build(rep),T2=A.build(rep);
assert.deepEqual(JSON.parse(JSON.stringify(T)),JSON.parse(JSON.stringify(T2)),'deterministic');
// one ability per kill for the killer, at the exact second; one attack per assist
assert.equal(T.acts.flat().filter(a=>a.a==='ability').length,kills.length,'one ability per real kill');
assert.equal(T.acts.flat().filter(a=>a.a==='attack').length,kills.reduce((n,e)=>n+(e.assists||[]).length,0),'one attack per real assist');
for(const e of kills){
 const v=A.clipAt(T,1-e.side,e.victim,e.t);assert.equal(v.clip,'death','victim dies at the kill second ('+e.t+')');
 const k=A.clipAt(T,e.side,e.killer,e.t);assert.ok(/^spell[1-4]$/.test(k.clip)||k.clip==='death','killer uses an ability (or traded): '+k.clip);
 if(k.clip!=='death')assert.match(k.label,/ilustrativa/,'which ability is not recorded by the engine: labelled');
}
// team fights: the first kill of each killer in a fight uses the ultimate
const tf=kills.filter(e=>e.kind==='teamfight');if(tf.length){const e=tf[0];const a=T.acts[e.side*5+e.killer].find(x=>x.t===e.t&&x.a==='ability');assert.equal(a.spell,4)}
// death lasts until the respawn of the same rule the 2D arena uses, then a respawn clip
const d=T.deaths.flat()[0];if(d){const i=T.deaths.findIndex(x=>x.includes(d));assert.equal(A.clipAt(T,Math.floor(i/5),i%5,d.until-0.01).clip,'death');assert.notEqual(A.clipAt(T,Math.floor(i/5),i%5,d.until+0.2).clip,'death')}
// nothing happens without an event: before the first kill everybody idles (movement is decided from positions)
assert.ok([0,1].every(i=>[0,1,2,3,4].every(j=>A.clipAt(T,i,j,1).clip==='idle')));
// objectives only from the engine's own lines
assert.ok(T.objectives.every(o=>rep.feed.some(e=>(Number.isFinite(e.at)?e.at:e.t)===o.t&&W.NexusArenaModel.objectiveOf(e.text))));
VM_MATH.random=rnd;
// clip names of the two real models (as listed in their GLB files) map to our actions
const diana=['diana_attack1.anm','diana_attack2.anm','diana_attack3.anm','diana_death.anm','diana_idle1.anm','diana_run.anm','diana_run_fast.anm','diana_spell1.anm','diana_spell2.anm','diana_spell3.anm','diana_spell4.anm'];
const zyra=['zyra_attack1','zyra_attack2','zyra_death','zyra_idle1','zyra_run','zyra_spell2','zyra_spell3','zyra_spell4','zyra_walk'];
const md=A.mapClips(diana),mz=A.mapClips(zyra);
assert.deepEqual([md.idle,md.run,md.spell4,md.death,md.respawn],['diana_idle1.anm','diana_run.anm','diana_spell4.anm','diana_death.anm','diana_idle1.anm'],'run_fast is not run');
assert.equal(mz.spell1,'zyra_attack1','a missing ability falls back to the model\'s own attack, never an invented motion');assert.equal(mz.spell4,'zyra_spell4');
// sources: nothing registered -> original figure; a registered source wins only for what it has
assert.equal(A.resolve('Ahri').kind,'original');
A.register({id:'teste',licence:'x',resolve:ch=>A.key(ch)==='diana'?{kind:'glb',url:'m/diana.glb'}:null});
assert.deepEqual([A.resolve('Diana').kind,A.resolve('Diana').source,A.resolve('Ahri').kind],['glb','teste','original']);
assert.equal(A.register({id:'teste',resolve:()=>null}),1,'same source never registered twice');
console.log(`anim-timeline ok: ${kills.length} abates → ${kills.length} habilidades, mortes e renascimentos do motor, sem aleatoriedade, clipes reais mapeados`);
