// Talent trials: fictional candidates only, budget, test matches, shortlist, invite, gradual reveal, migration, determinism.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function load(){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['team-org-data.js','league-base.js','leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','trials.js'])run(f);
 return ctx.window;
}
const W=load(),E=W.NexusEngine,J=o=>JSON.parse(JSON.stringify(o));
const real=new Set(W.NEXUS_DATA.players.map(p=>String(p.name).toLowerCase()));
const s=E.initial('paiN Gaming');s.money=1e6;
assert.deepEqual(J(E.trialsInfo(s).campaign),null);
// validation and budget
assert.match(E.trialOpen(s,4,6),/inválida/);assert.match(E.trialOpen(s,1,5),/inválida/);
{const poor=E.initial('paiN Gaming');poor.money=100;assert.match(E.trialOpen(poor,1,4),/Saldo/);assert.equal(poor.trials.campaign,null,'nothing changes on refusal')}
const m0=s.money,l0=s.career.ledger.length;assert.equal(E.trialOpen(s,2,6),'');assert.equal(s.money,m0-E.trialCost(2,6));assert.equal(s.career.ledger.length,l0+1);
assert.match(s.career.ledger[0].label,/simulada/);assert.match(E.trialOpen(s,1,4),/andamento/);
let i=E.trialsInfo(s);assert.equal(i.campaign.candidates.length,6);
// fictional: no catalogue name, no age or personal data, unique tags
for(const c of i.campaign.candidates){assert.ok(!real.has(c.tag.toLowerCase()),'never a real player name: '+c.tag);assert.ok(!('age' in c)&&!('birthdate' in c)&&!('pot' in c),'no personal data, potential hidden');}
assert.equal(new Set(i.campaign.candidates.map(c=>c.tag)).size,6);
// test matches narrow the estimate; limit 3
const w=c=>c.hi-c.lo,w0=i.campaign.candidates.map(w);
for(let k=0;k<3;k++)assert.equal(E.trialMatch(s),'');assert.match(E.trialMatch(s),/Limite/);
i=E.trialsInfo(s);i.campaign.candidates.forEach((c,k)=>assert.ok(w(c)<w0[k],'narrower after test matches'));
for(const c of s.trials.campaign.candidates)assert.ok(c.pot>=c.lo-6&&c.pot<=c.hi+6,'estimate stays near the hidden truth');
assert.ok(i.campaign.candidates.every(c=>['Recomendado','Observar','Dispensar'].includes(c.opinion)));
// shortlist (max 3) and invite
const ids=i.campaign.candidates.map(c=>c.tid);
assert.match(E.trialInvite(s,ids[0]),/shortlist/);
for(const t of ids.slice(0,3))assert.equal(E.trialShortlist(s,t),'');assert.match(E.trialShortlist(s,ids[3]),/até 3/);
assert.equal(E.trialShortlist(s,ids[2]),'','toggle off');assert.equal(E.trialShortlist(s,ids[3]),'');
const m1=s.money;assert.equal(E.trialInvite(s,ids[0]),'');assert.equal(s.money,m1-2000);assert.match(E.trialInvite(s,ids[0]),/já convidado/);
assert.equal(E.trialInvite(s,ids[1]),'');i=E.trialsInfo(s);assert.equal(i.prospects.length,2);
// gradual reveal: the range closes toward the hidden potential over the weeks
{const p=i.prospects.find(x=>x.tid===ids[0]),truth=s.trials.prospects.find(x=>x.tid===ids[0]).pot;s.day+=7*40;const q=E.trialsInfo(s).prospects.find(x=>x.tid===ids[0]);
 assert.ok(q.exact&&q.lo===truth&&q.hi===truth,'fully revealed after enough weeks');assert.ok(!p.exact||p.lo===p.hi);s.day-=7*40}
// close and history; release a prospect
assert.equal(E.trialClose(s),'');i=E.trialsInfo(s);assert.equal(i.campaign,null);assert.equal(i.history[0].invited,2);
assert.equal(E.trialRelease(s,ids[1]),'');assert.match(E.trialRelease(s,ids[1]),/indisponível/);
// determinism: same save state, same candidates
{const a=E.initial('LOUD'),b=E.initial('LOUD');a.money=b.money=1e6;E.trialOpen(a,1,8);E.trialOpen(b,1,8);assert.deepEqual(J(a.trials),J(b.trials))}
// migration: old saves and broken values
for(const bad of [undefined,null,5,'x',[],{version:2},{version:1,seq:-3,campaign:{id:7},prospects:'x',history:[null,{id:'a',day:1}]},{version:1,campaign:{id:'pn1',candidates:[{tid:'z'}],matches:99},prospects:[{tid:'a',tag:'A',role:'mid',now:1,pot:2,lo:1,hi:3,day:0},{bad:1}]}]){
 const t=E.initial('LOUD');t.trials=bad;const r=E.migrateTrials(t);assert.equal(r.version,1);assert.ok(Array.isArray(r.prospects)&&Array.isArray(r.history));
 const once=J(t.trials);E.migrateTrials(t);assert.deepEqual(J(t.trials),once,'idempotent');assert.doesNotThrow(()=>E.trialsInfo(t))}
{const t=E.initial('LOUD');delete t.trials;assert.doesNotThrow(()=>E.trialsInfo(t));}
// sandbox: no charge
{const t=E.initial('LOUD');t.sandbox=true;t.money=0;assert.equal(E.trialOpen(t,3,8),'');assert.equal(t.money,0)}
console.log('trials ok');
