// Transfers in stages: inquiry, club counter/accept/fail with cooldown, player demand (bench premium, length),
// registration through E.negotiate, expiry, free agents, limits, migration, inbox once, and neutrality.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(withTalks){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','staff.js',...(withTalks?['transfer-talks.js']:[]),'sim-long.js'])run(f);
 return ctx.window.NexusEngine;
}
const E=load(true),E0=load(false);
const clone=o=>JSON.parse(JSON.stringify(o));
const base=E.initial('paiN Gaming');E.autoLine(base);base.money=50e6;
const other=E.D.players.filter(p=>E.R.includes(p.role)&&p.team&&p.team!==base.team).sort((a,b)=>E.rating(b)-E.rating(a));
const target=other[0],cheap=other.at(-1);

// 1. Migration and inquiry: asking price explained, never below the quote minimum; duplicates blocked.
{const s=clone(base);s.talks={version:1,list:[{id:'x',player:'nobody',stage:'club'},'bad'],cooldown:null};E.migrateTalks(s);
 assert.equal(s.talks.list.length,0);assert.deepEqual(clone(s.talks.cooldown),{});
 const {talk}=E.talkStart(s,target.id),q=E.quote(s,target.id);
 assert.equal(talk.stage,'club');assert.ok(talk.ask>=q.minFee&&talk.ask>=q.fee);assert.match(talk.why,/pede/);
 assert.match(E.talkStart(s,target.id).error,/aberta/);}

// 2. Club: low offer rejected, near offer countered at midpoint, counter accepted -> player stage.
{const s=clone(base),{talk:t}=E.talkStart(s,target.id);
 assert.equal(E.talkOfferClub(s,t.id,Math.floor(t.ask*.5)).result,'rejected');
 const c=E.talkOfferClub(s,t.id,Math.ceil(t.ask*.9/1000)*1000);assert.equal(c.result,'counter');assert.ok(c.counter>Math.ceil(t.ask*.9/1000)*1000&&c.counter<=t.ask);
 assert.equal(E.talkOfferClub(s,t.id,c.counter).result,'accepted');assert.equal(E.talks(s)[0].stage,'player');}

// 3. Three failed offers end the talks and set a 28-day cooldown.
{const s=clone(base),{talk:t}=E.talkStart(s,cheap.id);for(let i=0;i<2;i++)E.talkOfferClub(s,t.id,0);
 const r=E.talkOfferClub(s,t.id,0);assert.equal(r.result,'failed');assert.equal(s.talks.cooldown[cheap.id],s.day+28);
 assert.match(E.talkStart(s,cheap.id).error,/sondagem/);s.day+=29;assert.ok(E.talkStart(s,cheap.id).talk);}

// 4. Player: demand explained (bench premium, contract length); accept -> ready -> registration via negotiate.
{const s=clone(base),{talk:t}=E.talkStart(s,target.id);E.talkOfferClub(s,t.id,t.ask);
 const d180=E.talkDemand(s,t.id,180),d360=E.talkDemand(s,t.id,360),d90=E.talkDemand(s,t.id,90);
 assert.ok(d360.weekly>=d180.weekly&&d90.weekly<=d180.weekly);assert.match(d180.why,/titular|reserva/);
 assert.match(E.talkComplete(s,t.id),/acordo/);
 const c=E.talkOfferPlayer(s,t.id,Math.ceil(d180.weekly*.9/100)*100,180);assert.equal(c.result,'counter');
 assert.equal(E.talkOfferPlayer(s,t.id,c.counter,180).result,'accepted');
 const m0=s.money;assert.equal(E.talkComplete(s,t.id),'');assert.ok(s.roster.includes(target.id));
 assert.equal(s.money,m0-t.ask);assert.equal(s.career.contracts[target.id].weekly,c.counter);assert.equal(E.talks(s)[0].stage,'done');}

// 5. Bench premium: a player who would not start asks 15% more than his quote.
{const s=clone(base),mine=E.player(s,s.lineup[cheap.role]);
 if(E.rating(cheap)<mine.overall){const {talk:t}=E.talkStart(s,cheap.id);E.talkOfferClub(s,t.id,t.ask);const d=E.talkDemand(s,t.id,180);
  assert.equal(d.bench,true);assert.ok(d.weekly>=Math.round(E.quote(s,cheap.id).weekly*1.15/100)*100-100);}}

// 6. Expiry after 14 days without answers; registration blocked without cash; cancel; limit of 5 open talks.
{const s=clone(base),{talk:t}=E.talkStart(s,target.id);for(let d=0;d<16;d++){s.training='rest';E.train(s)}
 assert.equal(E.talks(s)[0].stage,'expired');
 const u=clone(base),{talk:v}=E.talkStart(u,target.id);E.talkOfferClub(u,v.id,v.ask);E.talkOfferPlayer(u,v.id,E.talkDemand(u,v.id,180).weekly,180);
 u.money=0;assert.match(E.talkComplete(u,v.id),/Saldo/);assert.equal(E.talkCancel(u,v.id),'');
 const w=clone(base);for(const p of other.slice(1,6))assert.ok(E.talkStart(w,p.id).talk);assert.match(E.talkStart(w,other[7].id).error,/Limite/);}

// 7. Inbox gets each talk event once, also after re-sync and reload.
{const s=clone(base),{talk:t}=E.talkStart(s,target.id);E.talkOfferClub(s,t.id,t.ask);E.inboxSync(s);
 const n=E.inbox(s).filter(m=>/^talk:/.test(m.id)).length;assert.equal(n,2);const r=clone(s);E.inboxSync(r);
 assert.equal(E.inbox(r).filter(m=>/^talk:/.test(m.id)).length,2);}

// 8. Neutral: no talks -> identical game to a build without transfer-talks.js.
{const a=clone(base),b=clone(base),ra=seed(4),rb=seed(4);
 for(let i=0;i<3;i++)for(const [EE,x,r] of [[E,a,ra],[E0,b,rb]]){x.training='rest';EE.train(x);EE.autoLine(x);EE.draft(x);EE.simulate(x,false,r)}
 assert.equal(JSON.stringify(a),JSON.stringify(b));}
console.log('transfer-talks: sondagem, clube (contraproposta, recusa, encerramento), atleta, registro, prazo, limites, Inbox e neutralidade ok');
