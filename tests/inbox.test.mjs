// NEXUS Inbox phase 1: messages from real career events, stable ids, no duplicates after reloads,
// read/archive persistence, filters, history limit, old and corrupted saves.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(){
 const ctx=vm.createContext({window:{},console});
 const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js'])run(f);
 return ctx.window.NexusEngine;
}
const E=load();
const clone=o=>JSON.parse(JSON.stringify(o));

// Old save without the inbox block: migration creates it and the welcome arrives once.
let s=E.initial('paiN Gaming');delete s.inbox;E.autoLine(s);
assert.ok(E.inbox(s).some(m=>m.id==='welcome'),'welcome message');
const first=E.inbox(s).length;
for(let i=0;i<5;i++)E.inboxSync(s);
assert.equal(E.inbox(s).length,first,'syncing again adds nothing');

// Matches generate one staff report each; reloading the save never duplicates.
for(let i=0;i<6;i++){assert.ok(E.draft(s));const r=E.simulate(s,false,seed(500+i));assert.ok(!r.error,r.error);s=clone(s)}
const reports=E.inbox(s,{cat:'staff'});
assert.equal(reports.length,6,'one report per match');
assert.ok(reports.every(m=>/Vitória|Derrota/.test(m.subject)&&m.action?.page==='arena'));
const ids=E.inbox(s).map(m=>m.id);assert.equal(new Set(ids).size,ids.length,'unique ids');
const before=JSON.stringify(s.inbox);
for(let k=0;k<3;k++){s=clone(s);E.inboxSync(s)}
assert.equal(JSON.stringify(s.inbox),before,'reload + sync is idempotent');

// Sponsor offers become commercial messages, marked as fiction (simulated brands).
const sp=E.inbox(s,{cat:'commercial'});
assert.ok(sp.length>=1&&sp.every(m=>m.fiction&&m.action.page==='sponsors'),'sponsor offers');

// Read / unread / archive persist through the save.
const u0=E.inboxUnread(s);assert.ok(u0>0);
const target=reports[0].id;
assert.ok(E.inboxRead(s,target));assert.equal(E.inboxUnread(s),u0-1);
assert.ok(E.inboxArchive(s,target));s=clone(s);
assert.ok(!E.inbox(s).some(m=>m.id===target),'archived leaves the main view');
assert.ok(E.inbox(s,{view:'archived'}).some(m=>m.id===target),'archived view');
assert.equal(E.inboxArchive(s,'does-not-exist'),false);
// Deleted/trimmed messages are not recreated: their ids stay in `seen`.
s.inbox.items=s.inbox.items.filter(m=>m.id!=='welcome');E.inboxSync(s);
assert.ok(!E.inbox(s).some(m=>m.id==='welcome'),'removed message does not come back');
// Filters and search.
assert.ok(E.inbox(s,{view:'unread'}).every(m=>!m.read));
const q=E.inbox(s,{query:'DOM Arena'});assert.ok(q.length>0&&q.every(m=>/dom arena/i.test(m.subject+m.body+m.from)));
const pending=E.inbox(s).filter(m=>!m.read).length;assert.equal(E.inboxReadAll(s),pending);
assert.equal(E.inboxUnread(s),0,'mark all read');

// Contract warning appears once when a contract nears its end.
const pid=s.roster[0];s.career.contracts[pid].until=s.day+10;E.inboxSync(s);
const legal=E.inbox(s,{cat:'legal'});assert.equal(legal.filter(m=>m.id.startsWith('contract:'+pid)).length,1);
E.inboxSync(s);assert.equal(E.inbox(s,{cat:'legal'}).length,legal.length);

// Corrupted block: bad items dropped, fields sanitized, duplicates collapsed.
const bad=clone(s);bad.inbox.items.push(null,5,{id:''},{id:'x',cat:'hack',subject:{},read:'yes',action:{page:7}},{id:'x',subject:'dup'});bad.inbox.seen='oops';
E.migrateInbox(bad);
assert.equal(bad.inbox.items.filter(m=>m.id==='x').length,1);
const x=bad.inbox.items.find(m=>m.id==='x');assert.equal(x.cat,'board');assert.equal(x.subject,'');assert.equal(x.action,null);assert.equal(x.read,true);
assert.ok(Array.isArray(bad.inbox.seen));
bad.inbox='garbage';E.migrateInbox(bad);assert.equal(bad.inbox.version,1);

// History limit: the inbox never grows past 150 messages.
const big=clone(s);for(let i=0;i<400;i++)big.inbox.items.push({id:'f'+i,day:i,cat:'board',subject:'s',body:'b',read:i%2===0});
E.inboxSync(big);assert.ok(big.inbox.items.length<=150,'bounded: '+big.inbox.items.length);
assert.ok(JSON.stringify(big.inbox).length<200000,'inbox stays small');

// Determinism: two fresh engines, same seeds, same inbox.
const E2=load();let a=E2.initial('LOUD');E2.autoLine(a);let b=clone(a);
for(let i=0;i<3;i++){E2.draft(a);E2.simulate(a,false,seed(90+i));E2.draft(b);E2.simulate(b,false,seed(90+i))}
assert.equal(JSON.stringify(E2.inbox(a)),JSON.stringify(E2.inbox(b)),'deterministic');

console.log(`inbox: ${E.inbox(s).length} mensagens, ${reports.length} relatórios de partida, idempotente, saves antigos e corrompidos ok`);

// Market turnover: one digest instead of one message per transfer; own-club moves stay separate (05-PROMPT-028).
{
 const m=E.initial('paiN Gaming');E.autoLine(m);E.inboxSync(m);
 const mine=m.team,others=Object.keys(E.T).filter(t=>t!==mine).slice(0,3),ids=m.roster.slice(0,3);
 E.migrateCareer(m).aiMarket={version:1,lastSeason:1,budgets:{},history:[{season:1,id:ids[0],from:'',to:others[0],role:'mid'},{season:1,id:ids[1],from:others[1],to:others[2],role:'top'},{season:1,id:ids[2],from:others[0],to:mine,role:'sup'}]};
 // an older save already holding one message per transfer
 const old='move:1:'+ids[1]+':'+others[2];
 m.inbox.items.push({id:old,day:1,cat:'market',from:'Mercado',subject:'antiga',body:'x',read:false,archived:false,choices:[],seq:999});m.inbox.seen.push(old);
 const list=E.inbox(m),digest=list.find(x=>x.id==='market:1:digest');
 assert.ok(digest,'digest');assert.match(digest.subject,/2 movimentos/);assert.match(digest.body,/agente livre →/);assert.ok(!digest.body.includes('— →'));
 assert.equal(list.filter(x=>x.id.startsWith('move:1:')).length,1,'only the own-club move is separate');
 assert.ok(E.inbox(m,{view:'archived'}).some(x=>x.id===old),'old per-transfer message is archived, not deleted');
 assert.equal(E.inboxPriority(digest),'noise');
 assert.equal(E.inboxPriority({id:'a',choices:[{id:'y'}],resolved:null}),'decision');
 assert.equal(E.inboxPriority({id:'a',choices:[{id:'y'}],resolved:'y'}),'know');
 assert.equal(E.inboxSummary(digest),'Os movimentos do seu clube chegaram em mensagens separadas.');
 // restoring an archived message is respected on the next sync
 E.inboxArchive(m,old,false);E.inboxSync(m);assert.ok(E.inbox(m).some(x=>x.id===old));
 console.log('inbox digest: ok');
}
