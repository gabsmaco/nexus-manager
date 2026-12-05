// NEXUS Inbox phase 2: choices with verifiable consequences in the engine (player morale), promises with
// deadlines, every effect applied exactly once across responses, reloads, syncs and matches.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const ctx=vm.createContext({window:{},console});
const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js'])run(f);
const E=ctx.window.NexusEngine;
const clone=o=>JSON.parse(JSON.stringify(o));
const morale=(s,id)=>E.player(s,id).morale;
const effects=(s,prefix)=>E.inboxEffects(s).filter(e=>e.key.startsWith(prefix));

// Base save with one reserve player (a free agent added to the roster).
function base(){
 const s=E.initial('paiN Gaming');E.autoLine(s);
 const owned=new Set(Object.keys(s.career.ownership));
 const free=E.D.players.find(p=>p.role==='mid'&&!s.roster.includes(p.id)&&!owned.has(p.id)&&!Object.values(E.T).some(t=>(t.roster||[]).includes(p.id)));
 s.roster.push(free.id);E.migrateCareer(s);
 assert.ok(!Object.values(s.lineup).includes(free.id),'reserve is benched');
 return {s,res:free.id};
}

// 1. Bench request appears every 4 matches; promise kept when the player starts.
{
 let {s,res}=base();s.wins=3;s.losses=1;E.inboxSync(s);
 const msg=E.inbox(s).find(m=>m.id.startsWith('bench:'));assert.ok(msg,'bench message at 4 matches');
 assert.equal(msg.id.split(':')[1],res);assert.equal(msg.choices.length,2);
 assert.deepEqual(clone(E.inboxRespond(s,msg.id,'promise')),{ok:true});
 assert.equal(E.inboxRespond(s,msg.id,'promise').ok,false,'cannot answer twice');
 assert.equal(E.inboxRespond(s,msg.id,'explain').ok,false,'cannot change the answer');
 assert.equal(E.inboxPromises(s).filter(p=>p.status==='open').length,1);
 s=clone(s);
 // Start the reserve and play: promise kept, +5 once.
 const role=E.player(s,res).role;s.lineup[role]=res;
 assert.ok(E.draft(s));const before=morale(s,res);const r=E.simulate(s,false,seed(11));assert.ok(!r.error,r.error);
 const kept=effects(s,'kept:');assert.equal(kept.length,1);assert.equal(kept[0].delta,5);
 assert.equal(E.inboxPromises(s)[0].status,'kept');
 assert.ok(E.inbox(s).some(m=>m.id.includes(':kept')),'kept message posted');
 assert.ok(morale(s,res)>=Math.min(100,before+5-4),'morale includes the +5 (match result can move it ±3/4)');
 const m1=morale(s,res);for(let i=0;i<3;i++){s=clone(s);E.inboxSync(s)}
 assert.equal(morale(s,res),m1,'reload + sync never reapplies');assert.equal(effects(s,'kept:').length,1);
}

// 2. Promise broken after 3 matches on the bench: −10 once.
{
 let {s,res}=base();s.wins=2;s.losses=2;E.inboxSync(s);
 const msg=E.inbox(s).find(m=>m.id.startsWith('bench:'));E.inboxRespond(s,msg.id,'promise');
 for(let i=0;i<3;i++){assert.ok(E.draft(s));const r=E.simulate(s,false,seed(40+i));assert.ok(!r.error,r.error);s=clone(s)}
 const br=effects(s,'broken:');assert.equal(br.length,1);assert.equal(br[0].delta,-10);assert.equal(br[0].player,res);
 assert.equal(E.inboxPromises(s)[0].status,'broken');
 for(let i=0;i<2;i++){E.draft(s);E.simulate(s,false,seed(60+i))}
 assert.equal(effects(s,'broken:').length,1,'broken effect only once');
}

// 3. Explaining instead of promising: −3 immediately, once.
{
 let {s,res}=base();s.wins=4;s.losses=0;E.inboxSync(s);
 const msg=E.inbox(s).find(m=>m.id.startsWith('bench:'));const m0=morale(s,res);
 assert.ok(E.inboxRespond(s,msg.id,'explain').ok);assert.equal(morale(s,res),Math.max(0,m0-3));
 s=clone(s);E.inboxSync(s);assert.equal(morale(s,res),Math.max(0,m0-3));
 assert.equal(E.inboxPromises(s).length,0,'no promise');
}

// 4. Press conference after three losses.
{
 let {s}=base();
 for(let i=0;i<3;i++){E.draft(s);E.simulate(s,false,seed(80+i))}
 for(const r of s.history.slice(-3))r.win=false;E.inboxSync(s);
 const msg=E.inbox(s).find(m=>m.id.startsWith('press:'));assert.ok(msg,'press message after 3 losses');assert.ok(msg.fiction);
 const starters=Object.values(s.lineup).filter(Boolean),m0=starters.map(id=>morale(s,id));
 assert.ok(E.inboxRespond(s,msg.id,'shield').ok);
 starters.forEach((id,i)=>assert.equal(morale(s,id),Math.min(100,m0[i]+2)));
 assert.equal(E.inboxRespond(s,msg.id,'blame').ok,false);
 s=clone(s);E.inboxSync(s);starters.forEach((id,i)=>assert.equal(morale(s,id),Math.min(100,m0[i]+2)));
}

// 5. Renewal promise: kept when renewed in time (+4), broken when the deadline passes (−8).
for(const renew of [true,false]){
 let {s}=base();const pid=s.roster[0];s.career.contracts[pid].until=s.day+10;E.inboxSync(s);
 const msg=E.inbox(s).find(m=>m.id.startsWith('contract:'+pid));assert.ok(msg&&msg.choices.length===2);
 assert.ok(E.inboxRespond(s,msg.id,'promise').ok);
 if(renew)s.career.contracts[pid].until+=180;else s.day+=11;
 s=clone(s);E.inboxSync(s);
 const e=E.inboxEffects(s).filter(x=>x.key.startsWith(renew?'kept:renew':'broken:renew'));
 assert.equal(e.length,1);assert.equal(e[0].delta,renew?4:-8);
 E.inboxSync(s);assert.equal(E.inboxEffects(s).length,1,'renewal effect once');
}

// 6. Tampered save cannot grant itself effects: effects come from code, not from save data.
{
 let {s,res}=base();s.wins=4;s.losses=0;E.inboxSync(s);
 const m=s.inbox.items.find(x=>x.id.startsWith('bench:'));m.choices.push({id:'mega',label:'+50 moral'});
 const m0=morale(s,res);const r=E.inboxRespond(s,m.id,'mega');
 assert.ok(!r.ok||morale(s,res)<=m0,'unknown choice never raises morale');
 s.inbox.effects.push({key:'fake',player:res,delta:50});E.migrateInbox(s);assert.ok(morale(s,res)<=m0,'ledger edits do not change morale');
 // Corrupted promise data is sanitized.
 s.inbox.promises=[null,{id:'x'},{id:'y',kind:'start',player:res,status:'weird'}];E.migrateInbox(s);
 assert.equal(s.inbox.promises.length,1);assert.equal(s.inbox.promises[0].status,'void');
}

console.log('inbox-actions: promessas cumpridas/quebradas, explicação, entrevista, renovação, efeitos únicos e save adulterado ok');
