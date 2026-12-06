// UT batch (ut-lote-alto-impacto): chemistry with explanation and low ceiling, offline cup on the shared engine,
// deterministic, one reward per stage (reload/replay never pays twice), migration of old/corrupted saves.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const load=()=>{const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','ut-cup.js'])vm.runInContext(readFileSync(f,'utf8'),c);return c.window};
const R=['top','jungle','mid','adc','sup'];
// a squad of five T1 players in their own positions (strong chemistry) as cards
const setup=W=>{const E=W.NexusEngine,s=E.initial('LOUD');const t1=R.map(r=>E.D.players.find(p=>p.team==='T1'&&p.role===r));
 s.cards=t1.map((p,i)=>({uid:'u'+i,id:p.id,rating:80,rarity:'OURO'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'u'+i]));s.coins=0;s.sandbox=false;return {E,s}};
{const W=load(),{E,s}=setup(W),U=W.DomUtCup;
 // chemistry: position fit + same team, explained, ceiling +3
 const ch=U.chem(s);assert.ok(ch.complete);assert.ok(ch.parts.some(x=>x.k==='posicao'&&x.pts===20));assert.ok(ch.parts.some(x=>x.k==='time'));
 assert.ok(ch.bonus>=2&&ch.bonus<=3,String(ch.bonus));assert.ok(ch.links.length>=4&&ch.links.every(l=>typeof l[2]==='string'));
 // off-position squad: lower chemistry
 const s2=JSON.parse(JSON.stringify(s));s2.squad={top:'u1',jungle:'u0',mid:'u2',adc:'u3',sup:'u4'};assert.ok(U.chem(s2).score<ch.score);
 // migration: old save without utCup, corrupted values
 delete s.utCup;assert.equal(U.migrate(s).stage,0);s.utCup={version:1,cup:-3,stage:99,results:'x',paid:[1,'a','a']};const m=U.migrate(s);
 assert.equal(m.cup,1);assert.equal(m.stage,0);assert.deepEqual(JSON.parse(JSON.stringify(m.paid)),['a']);assert.ok(Array.isArray(m.results));
 delete s.utCup;
 // play: reward once per stage, deterministic
 const r1=U.play(s);assert.ok(!r1.error,r1.error);assert.equal(s.coins,r1.reward);assert.equal(s.utCup.paid.length,1);
 const coins=s.coins,saved=JSON.stringify(s);
 // "reload": the same save object revived plays the NEXT stage (or refuses when the cup ended), never repays stage 0
 const s3=JSON.parse(saved);const again=U.play(s3);if(!again.error)assert.notEqual(again.id,r1.id);assert.ok(s3.coins>=coins);
 assert.equal(s3.utCup.paid.filter(x=>x===r1.id).length,1);
 // a forced replay of a paid stage is refused
 const s4=JSON.parse(saved);s4.utCup.stage=r1.stage;s4.utCup.done=false;assert.match(U.play(s4).error,/já disputada/);assert.equal(s4.coins,coins);
 // determinism across independent engines
 const W2=load(),b=setup(W2);const r2=W2.DomUtCup.play(b.s);assert.equal(JSON.stringify([r2.win,r2.kills,r2.enemy,r2.seed]),JSON.stringify([r1.win,r1.kills,r1.enemy,r1.seed]));
 // full cup: ends (champion or eliminated), then a new cup starts at stage 0
 let guard=0;while(!s.utCup.done&&guard++<5)assert.ok(!U.play(s).error);assert.ok(s.utCup.done);
 assert.match(U.play(s).error,/encerrada/);assert.equal(U.next(s).cup,2);assert.equal(s.utCup.stage,0);
 // incomplete squad
 const s5=JSON.parse(saved);s5.squad.mid=null;delete s5.utCup;assert.match(U.play(s5).error,/cinco posições/);
 // the normal card battle uses the same chemistry bonus
 assert.equal(E.utChem(s).bonus,ch.bonus);assert.ok(E.utChem(s).bonus<=3)}
// odds: computed from the real draw; sums to 100; Flash 3.5%; matches a large simulated draw within tolerance
{const W=load(),{E,s}=setup(W),U=W.DomUtCup;const o=U.odds().perCard;
 const sum=Object.values(o).reduce((a,b)=>a+b,0);assert.ok(Math.abs(sum-100)<1e-9,String(sum));assert.ok(Math.abs(o.FLASH-3.5)<1e-9);
 let seed=7;const rng=()=>(seed=(seed*16807)%2147483647)/2147483647;s.sandbox=true;s.cards=[];
 for(let i=0;i<1200;i++)E.pack(s,rng);const n=s.cards.length,obs=k=>s.cards.filter(c=>c.rarity===k).length/n*100;
 for(const k of Object.keys(o))assert.ok(Math.abs(obs(k)-o[k])<2.5,k+' observado '+obs(k).toFixed(2)+' vs '+o[k].toFixed(2));
 // recycling: keeps the best copy and every squad card; value shown first; stale quote refused; idempotent
 s.sandbox=false;s.coins=0;const p=E.D.players.find(x=>x.role==='mid');
 s.cards=[{uid:'a',id:p.id,role:'mid',rating:70,rarity:'PRATA'},{uid:'b',id:p.id,role:'mid',rating:80,rarity:'OURO'},{uid:'c',id:p.id,role:'mid',rating:60,rarity:'BRONZE'},{uid:'d',id:'x-unique',role:'top',rating:70,rarity:'PRATA'}];
 s.squad={mid:'c'};const q=U.quote(s);
 assert.equal(JSON.stringify(q.cards.map(c=>c.uid).sort()),'["a"]','mantém a melhor (b) e a do squad (c)');assert.equal(q.coins,40);
 s.cards.push({uid:'e',id:p.id,role:'mid',rating:50,rarity:'BRONZE'});assert.match(U.recycle(s,q.sig).error,/mudou/);assert.equal(s.coins,0);
 const q2=U.quote(s);const r=U.recycle(s,q2.sig);assert.equal(r.recycled,2);assert.equal(s.coins,60);
 assert.equal(JSON.stringify(s.cards.map(c=>c.uid).sort()),'["b","c","d"]');assert.match(U.recycle(s,U.quote(s).sig).error,/Nenhuma/)}
// CHATGPT-REVIEW 7426378831: 'jogaram juntos' only with overlapping periods; the advertised +3 is reachable
{const W=load(),U=W.DomUtCup;
 const A={history:[{team:'X',from:'2020-01-01',to:'2021-06-01'}]},B={history:[{team:'X',from:'2021-01-01',to:'2022-01-01'}]},C={history:[{team:'X',from:'2022-02-01',to:null}]};
 assert.deepEqual({...U.together(A,B)},{team:'X',overlap:true},'overlapping periods: played together');
 assert.deepEqual({...U.together(A,C)},{team:'X',overlap:false},'same club, different times: NOT together');
 assert.deepEqual({...U.together({history:[{team:'X',from:'2023-01-01',to:null}]},{history:[{team:'X',from:'2024-01-01',to:null}]})},{team:'X',overlap:true},'both still there');
 assert.equal(U.together({history:[{team:'X'}]},{history:[{team:'X'}]}).overlap,false,'no dates: never claimed');
 assert.equal(U.together({history:[{team:'X',from:'2020-01-01',to:'2020-06-01'}]},{history:[{team:'Y',from:'2020-01-01',to:null}]}),null);
 const {s}=setup(W);const ch=U.chem(s);assert.equal(ch.score,100,'five teammates in position = maximum');assert.equal(ch.bonus,3,'the advertised +3 is reachable');
 // every 'jogaram juntos' shown for a real squad is backed by overlapping periods
 const E=W.NexusEngine,pick=R.map(r=>E.D.players.filter(p=>p.role===r&&(p.history||[]).length>2)[7]);
 s.cards=pick.map((p,i)=>({uid:'v'+i,id:p.id,rating:70,rarity:'PRATA'}));s.squad=Object.fromEntries(R.map((r,i)=>[r,'v'+i]));
 for(const l of U.chem(s).links.filter(l=>/^jogaram juntos/.test(l[2]))){const a=pick[R.indexOf(l[0])],b=pick[R.indexOf(l[1])];assert.ok(U.together(a,b)?.overlap,l.join(' '))}}
// ut-arena-copa: start -> arena -> reveal; the outcome stays hidden, pays once, survives a reload without re-roll
{const W=load(),U=W.DomUtCup,{s}=setup(W);
 const a=U.start(s);assert.ok(!a.error,a.error);assert.ok(a.game.report.snapshots.length&&a.game.report.feed.length,'full engine report for the DOM Arena');
 assert.equal(s.coins,0,'no coins before the reveal');assert.equal(s.utCup.stage,0,'stage not advanced before the reveal');assert.equal(s.utCup.results.length,0,'result not listed before the reveal');
 assert.match(U.start(s).error,/esperando/,'a second start while pending is refused');
 assert.ok(JSON.stringify(s.utCup.pending).length<1500,'the save keeps inputs, not the report');
 // reload before the reveal: same match rebuilt, no re-roll
 const re=JSON.parse(JSON.stringify(s));const rp=U.replay(re);assert.ok(!rp.error,rp.error);assert.equal(JSON.stringify([rp.game.win,rp.game.kills,rp.game.enemy]),JSON.stringify([a.game.win,a.game.kills,a.game.enemy]),'replay = same match');
 const v=U.reveal(re);assert.equal(re.coins,v.reward,'paid at the reveal');assert.equal(JSON.stringify(U.reveal(re).error!==undefined),'true','nothing left to reveal');assert.equal(re.coins,v.reward,'never twice');
 assert.equal(re.utCup.stage,v.win?1:0);assert.equal(re.utCup.done,!v.win);
 // a corrupted pending is dropped; an old save (no credited) counts paid stages as already credited
 const old={...JSON.parse(JSON.stringify(re)),utCup:{version:1,cup:1,stage:1,done:false,results:[],paid:['cup1-s0']}};const m=U.migrate(old);
 assert.equal(JSON.stringify(m.credited),JSON.stringify(['cup1-s0']));assert.equal(m.pending,null);
 const bad=JSON.parse(JSON.stringify(s));bad.utCup.pending={id:'x'};assert.equal(U.migrate(bad).pending,null,'corrupted pending dropped');
 // recorded replay later, and an engine/catalogue change is reported instead of showing another match
 assert.ok(!U.replay(re,v.id).error,'recorded match can be replayed');
 const t=JSON.parse(JSON.stringify(re));t.utCup.results[0].kills+=7;assert.match(U.replay(t,v.id).error,/mudou/)}
// softlock recovery: empty collection / zero coins / missing any role, guaranteed permanent card per
// loaned role, coins once per day regardless of squad, recovery cards never recycled
{const W=load(),U=W.DomUtCup,{E,s}=setup(W);s.cards=[];s.squad={};s.coins=0;s.day=1;
 const done=U.completeSquad(s);assert.ok(done.complete);assert.equal(done.added,5);
 assert.equal(s.cards.length,0,'loans stay outside the permanent collection');
 assert.equal(s.utLoans.length,5);assert.ok(s.utLoans.every(c=>c.loan&&c.rating===65));
 const r=U.recovery(s);assert.ok(!r.error,r.error);assert.equal(s.coins,r.reward);
 assert.deepEqual([...r.granted].sort(),[...R].sort(),'every loaned role grants a permanent card, win or loss');
 assert.equal(s.cards.length,5);assert.ok(s.cards.every(c=>c.recovery&&c.rating===65&&!c.loan));
 assert.equal(s.utLoans.length,0,'loans replaced and pruned as orphans');
 assert.ok(R.every(role=>s.cards.some(c=>c.uid===s.squad[role]&&c.role===role)),'squad now holds the recovery cards');
 for(let i=0;i<12;i++)assert.ok(U.recovery(s).already,'rapid clicks never pay twice');
 // swapping the squad the same day never pays again (id is per day, no squad hash)
 const swap=JSON.parse(JSON.stringify(s));[swap.squad.top,swap.squad.mid]=[swap.squad.mid,swap.squad.top];
 assert.ok(U.recovery(swap).already,'squad swap same day never pays twice');assert.equal(swap.coins,s.coins);
 assert.equal(swap.cards.length,5,'no duplicate recovery cards');
 const re=JSON.parse(JSON.stringify(s));assert.ok(U.recovery(re).already,'reload never pays twice');assert.equal(re.coins,s.coins);
 assert.equal(U.quote(s).cards.length,0,'recovery cards are never recycled');
 const dup=JSON.parse(JSON.stringify(s));dup.cards.push({...dup.cards[0],uid:'recovery-dup'});
 assert.equal(U.quote(dup).cards.length,0,'duplicate recovery cards are never recycled either');
 assert.match(U.recycle(dup,U.quote(dup).sig).error,/Nenhuma/);
 const s2=JSON.parse(JSON.stringify(s));s2.coins=120;s2.day=2;delete s2.utRecovery;assert.ok(!U.recovery(s2).error);assert.ok(s2.coins>120);
 // defeat also grants the guaranteed card for the loaned role
 const weak=setup(W).s;weak.cards.forEach(c=>c.rating=40);weak.cards.splice(3,1);delete weak.squad.adc;weak.coins=0;weak.day=1;
 const wr=U.recovery(weak);assert.ok(!wr.error,wr.error);assert.equal(wr.win,false,'weak squad loses the recovery match');
 assert.deepEqual([...wr.granted],['adc']);assert.ok(weak.cards.some(c=>c.recovery&&c.role==='adc'&&c.uid===weak.squad.adc));
 assert.equal(weak.utLoans.length,0);assert.equal(weak.coins,120,'loss still pays the recovery coins');
 // old saves: loans stored in s.cards migrate to s.utLoans, preserving the squad reference
 const old=setup(W).s;old.cards=[];old.squad={};U.completeSquad(old);
 old.cards=[...old.utLoans];delete old.utLoans;U.migrate(old);
 assert.equal(old.cards.length,0);assert.equal(old.utLoans.length,5);assert.equal(U.missingRoles(old).length,0);
 // any single missing role is filled by one loan; permanent cards are preserved
 for(const role of R){const one=setup(W).s,idx=R.indexOf(role);one.cards.splice(idx,1);delete one.squad[role];
  const x=U.completeSquad(one);assert.ok(x.complete,role);assert.equal(x.added,1,role);
  assert.equal(one.cards.length,4,role);assert.equal(one.utLoans.length,1,role);assert.equal(one.utLoans[0].role,role)}}
 // card grant is separate from the daily coins: coins already paid today still grant the loaned role's
 // card (reward 0, coins untouched); old day+hash receipts migrate to rec-day-<day> and never pay again
 {const W=load(),U=W.DomUtCup;
  const paid=setup(W).s;paid.cards.splice(3,1);delete paid.squad.adc;paid.coins=777;paid.day=3;
  paid.utRecovery={paid:['rec-day-3']};
  const pr=U.recovery(paid);assert.ok(!pr.error,pr.error);assert.equal(pr.already,true);
  assert.equal(pr.reward,0,'coins pay once per day');assert.equal(paid.coins,777,'coins untouched');
  assert.deepEqual([...pr.granted],['adc'],'loaned role still grants its card after coins were paid');
  assert.ok(paid.cards.some(c=>c.recovery&&c.role==='adc'&&c.uid===paid.squad.adc));
  assert.equal(paid.utLoans.length,0);
  assert.deepEqual(JSON.parse(JSON.stringify(paid.utRecovery.paid)),['rec-day-3'],'no duplicate receipt');
  const again=U.recovery(paid);assert.ok(again.already&&again.error,'nothing left to grant: refused');
  assert.equal(paid.coins,777);assert.equal(paid.cards.filter(c=>c.recovery).length,1,'no duplicate card');
  // legacy receipts rec-day-<day>-<hash> normalize to rec-day-<day> (deduped) and block a second payment
  const legacy=setup(W).s;legacy.cards.splice(3,1);delete legacy.squad.adc;legacy.coins=50;legacy.day=4;
  legacy.utRecovery={paid:['rec-day-4-abc123','rec-day-4-def456','rec-day-2-xyz']};
  const lr=U.recovery(legacy);assert.ok(!lr.error,lr.error);assert.equal(lr.reward,0,'migrated day never pays again');
  assert.equal(legacy.coins,50);assert.deepEqual([...lr.granted],['adc'],'card still granted on migrated day');
  assert.deepEqual(JSON.parse(JSON.stringify(legacy.utRecovery.paid)),['rec-day-4','rec-day-2']);
  const mig=setup(W).s;mig.utRecovery={paid:['rec-day-5-somehash']};U.migrate(mig);U.migrate(mig);
  assert.deepEqual(JSON.parse(JSON.stringify(mig.utRecovery.paid)),['rec-day-5'],'receipt migration idempotent')}
 // orphan loans are pruned once replaced/unreferenced; migration is idempotent
 {const W=load(),U=W.DomUtCup,orphan=setup(W).s;orphan.cards=[];orphan.squad={};U.completeSquad(orphan);const permanent=setup(W).s.cards[0];
  orphan.cards=[permanent];orphan.squad.top=permanent.uid;
  U.migrateLoans(orphan);
  assert.equal(orphan.utLoans.length,4,'replaced top loan pruned');
  assert.ok(!orphan.utLoans.some(c=>c.role==='top'));
  const once=JSON.stringify(orphan);U.migrateLoans(orphan);U.migrate(orphan);
  assert.equal(JSON.stringify(orphan.utLoans),JSON.stringify(JSON.parse(once).utLoans),'repeated migration idempotent');
  // unassigning every loan prunes all; completeSquad then recreates only referenced loans
  orphan.cards=[];orphan.squad={};U.migrateLoans(orphan);assert.equal(orphan.utLoans.length,0);
  const rebuilt=U.completeSquad(orphan);assert.ok(rebuilt.complete);assert.equal(rebuilt.added,5);
  assert.equal(orphan.utLoans.length,5);assert.ok(orphan.utLoans.every(c=>Object.values(orphan.squad).includes(c.uid)))}
 // UI persistence contract: save() === false rolls back coins/paid/squad/loans (static wiring check)
 {const ui=readFileSync('ui-ut.js','utf8');
  assert.match(ui,/permanentCards=.*filter\(c=>c&&!c\.loan\)/,'collection excludes loans');
  assert.match(ui,/\.\.\.permanentCards\(\),\.\.\.\(s\.utLoans\|\|\[\]\)/,'squad displays loans');
  assert.match(ui,/mirror-pending/,'mirror-pending outcome is awaited, not rolled back blindly');
  assert.match(ui,/utRestore\(before\);return false/,'settled non-persistence rolls back');
  assert.match(ui,/utSnapshot\(\).*await utPersist\(before\)/s,'recovery/complete persist transactionally')}
// Runtime UI rollback: load the real ui-ut.js handler in vm; save()===false after mutation restores state.
{const W=load(),U=W.DomUtCup,handlers=[];let renders=0;const toasts=[];
 const state={coins:0,cards:[],squad:{},utLoans:[],day:1,sandbox:false};
 const sandbox={console,window:{DomUtCup:U},document:{addEventListener:(type,fn)=>handlers.push(fn),getElementById:()=>null},
  s:state,page:'cards',lastPack:[],R,role:r=>r.toUpperCase(),save:()=>false,render:()=>{renders++},toast:m=>toasts.push(String(m))};
 sandbox.window.window=sandbox.window;
 vm.runInContext(readFileSync('ui-ut.js','utf8'),vm.createContext(sandbox),{filename:'ui-ut.js'});
 const click=a=>{const button={dataset:{a,id:''}};
  const event={target:{closest:sel=>sel==='[data-a]'?button:null},preventDefault(){},stopImmediatePropagation(){}};
  for(const fn of handlers)fn(event)};
 const before=JSON.stringify(state);const tick=()=>new Promise(r=>setTimeout(r,0));
 click('utrecovery');await tick();
 assert.equal(JSON.stringify(state),before,'utrecovery rollback restores coins/squad/loans/utRecovery');
 assert.equal(renders,1,'render called after utrecovery rollback');
 assert.match(toasts.at(-1),/Falha ao salvar/);
 click('utcomplete');await tick();
 assert.equal(JSON.stringify(state),before,'utcomplete rollback restores squad/loans');
 assert.equal(renders,2,'render called after utcomplete rollback');
 assert.match(toasts.at(-1),/Falha ao salvar/);
 // save()=false but mirror confirms: persisted, so NO rollback (recover() would resurrect it otherwise)
 let where='mirror-pending';sandbox.window.NexusStore={status:()=>({where}),pending:Promise.resolve().then(()=>{where='mirror'})};
 click('utrecovery');await tick();await tick();
 assert.notEqual(JSON.stringify(state),before,'mirror-confirmed recovery is kept, not rolled back');
 assert.ok(state.coins>0&&state.utRecovery.paid.length===1,'reward credited exactly once');
 assert.doesNotMatch(toasts.at(-1),/Falha ao salvar/)}

// Runtime UT transaction (Web Locks cycle): mutation runs on a draft via NexusStore.transact; on
// non-persistence s becomes the committed state (no coins/cards lost), on success the reward lands once.
{const W=load(),U=W.DomUtCup,handlers=[];let renders=0;const toasts=[];
 const committed={coins:0,cards:[],squad:{},utLoans:[],day:1,sandbox:false};
 let persist=true;
 const transact=async(key,fn)=>{assert.equal(key,'k');const draft=JSON.parse(JSON.stringify(committed));
  const result=fn(draft);
  if(!persist)return {ok:false,where:'none',state:JSON.parse(JSON.stringify(committed)),result};
  Object.assign(committed,JSON.parse(JSON.stringify(draft)));
  return {ok:true,where:'primary',state:draft,result,seq:2}};
 const sandbox={console,window:{DomUtCup:U,NexusStore:{transact}},document:{addEventListener:(type,fn)=>handlers.push(fn),getElementById:()=>null},
  s:JSON.parse(JSON.stringify(committed)),store:'k',page:'cards',lastPack:[],R,role:r=>r.toUpperCase(),
  save:()=>{throw new Error('save() must not be called inside the transaction')},render:()=>{renders++},toast:m=>toasts.push(String(m))};
 sandbox.window.window=sandbox.window;
 vm.runInContext(readFileSync('ui-ut.js','utf8'),vm.createContext(sandbox),{filename:'ui-ut.js'});
 const click=a=>{const button={dataset:{a,id:''}};
  const event={target:{closest:sel=>sel==='[data-a]'?button:null},preventDefault(){},stopImmediatePropagation(){}};
  for(const fn of handlers)fn(event)};
 const tick=()=>new Promise(r=>setTimeout(r,0));
 persist=false;click('utrecovery');await tick();await tick();
 assert.equal(sandbox.s.coins,0,'failed transaction restores committed coins');
 assert.equal(sandbox.s.cards.length,0,'failed transaction grants no cards');
 assert.match(toasts.at(-1),/Falha ao salvar/);
 persist=true;click('utrecovery');await tick();await tick();
 assert.ok(sandbox.s.coins>0&&sandbox.s.cards.length===5,'confirmed transaction credits reward and cards');
 const coins=sandbox.s.coins;click('utrecovery');await tick();await tick();
 assert.equal(sandbox.s.coins,coins,'second claim under transaction never pays twice');
 assert.equal(sandbox.s.cards.length,5,'no duplicate cards');
 console.log('ut transact runtime ok')}
console.log('ut-cup ok');
