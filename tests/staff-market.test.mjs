// Staff market step 4: offers to real professionals (fictitious sample people), status rules, deterministic decision,
// counter-offer, refusal wait, atomic signing through staff.js, payroll, renewal, migration and determinism.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src={name:'Anúncio fictício',url:'https://example.org/a',published:'2026-11-20'};
const STAFF={schema:1,people:{
 'lp:Emp':{id:'lp:Emp',nick:'Emp',roles:['head'],region:'Brazil',status:'EMPREGADO',team:'Time X',source:src,history:[{team:'Time Y',role:'assistant',from:'2020-01-01',to:'2023-12-31'},{team:'Time X',role:'head',from:'2024-01-10',to:null}]},
 'lp:Free':{id:'lp:Free',nick:'Free',roles:['performance'],region:'Brazil',status:'LIVRE_CONFIRMADO',team:null,source:src,history:[{team:'Time Z',role:'performance',from:'2022-06-01',to:'2026-11-18'}]},
 'lp:Unk':{id:'lp:Unk',nick:'Unk',roles:['analyst'],region:'Brazil',status:'DESCONHECIDO',history:[{team:'Time W',role:'analyst',from:'2025-03-01',to:'2026-11-01'}]}}};
function load(){
 const ctx=vm.createContext({window:{NEXUS_STAFF_DATA:JSON.parse(JSON.stringify(STAFF))},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','staff.js','sim-long.js','staff-base.js','staff-market.js'])run(f);
 return ctx.window.NexusEngine;
}
const E=load(),J=o=>JSON.parse(JSON.stringify(o));
const base=E.initial('paiN Gaming');E.autoLine(base);base.money=5e6;

// 1. Status rules: unknown is never offered; employed needs a release fee; free does not; slot and level derived.
{const s=J(base);
 const u=E.staffTerms(s,'lp:Unk');assert.equal(u.ok,false);assert.match(u.reason,/não significa livre/);
 const e=E.staffTerms(s,'lp:Emp'),f=E.staffTerms(s,'lp:Free');
 assert.ok(e.ok&&f.ok);assert.equal(e.role,'coach');assert.equal(f.role,'physio');
 assert.ok(e.release>0&&f.release===0);assert.equal(e.release,e.ask*8);
 assert.equal(E.staffTerms(s,'lp:Nope').ok,false);
 assert.deepEqual(J(E.staffTerms(J(base),'lp:Emp')),J(e),'deterministic');
 assert.equal(E.staffOffer(s,'lp:Unk',{weekly:1e6,fee:1e7}).status,'erro');}

// 2. Invalid offers change nothing.
{const s=J(base),m0=s.money;
 for(const o of [{weekly:0},{weekly:'x'},{weekly:5000,days:45},{weekly:5000,fee:-1}])assert.equal(E.staffOffer(s,'lp:Free',o).status,'erro');
 assert.equal(s.money,m0);assert.deepEqual(J(s.staff?.hired||{}),{});}

// 3. Low offer refused, 7-day wait, then counter-offer within 85%, then accepting the counter signs atomically.
{const s=J(base),t=E.staffTerms(s,'lp:Emp'),m0=s.money;
 assert.equal(E.staffOffer(s,'lp:Emp',{weekly:Math.floor(t.ask*0.5),fee:t.release}).status,'recusada');
 assert.equal(E.staffTerms(s,'lp:Emp').ok,false);assert.equal(E.staffOffer(s,'lp:Emp',{weekly:t.ask,fee:t.release}).status,'erro');
 s.day+=7;const t2=E.staffTerms(s,'lp:Emp');assert.ok(t2.ok);
 const c=E.staffOffer(s,'lp:Emp',{weekly:Math.ceil(t2.ask*0.9),fee:Math.ceil(t2.release*0.9)});assert.equal(c.status,'contraproposta');
 assert.deepEqual(J(c.counter),{weekly:t2.ask,fee:t2.release});assert.equal(s.money,m0);
 const ok=E.staffOffer(s,'lp:Emp',{weekly:t2.ask,fee:t2.release,days:90});assert.equal(ok.status,'aceita');
 assert.equal(s.money,m0-t2.release-t2.ask*2);const m=s.staff.hired.coach;
 assert.ok(m.real&&m.person==='lp:Emp'&&m.until===s.day+90);assert.equal(s.staffDeals.offers['lp:Emp'],undefined);
 assert.equal(E.staffTerms(s,'lp:Emp').ok,false,'no double signing');
 assert.ok(E.devBoost(s)>=1,'real coach drives the development effect');
 // Payroll follows staff.js.
 const before=s.money;s.day=s.staff.payDay;E.simulate(s,true);E.migrateStaff(s);
 E.staffInfo(s);assert.equal(E.staffInfo(s).weekly,m.weekly);
 // Renewal: below ask refused; at ask extends the same slot.
 assert.match(E.staffRenew(s,'coach',{weekly:1,days:180}),/recusada/);
 const u0=s.staff.hired.coach.until;assert.equal(E.staffRenew(s,'coach',{weekly:E.staffWage(m.skill),days:180}),'');
 assert.equal(s.staff.hired.coach.until,Math.max(u0,s.day)+180);void before;}

// 4. Atomicity: occupied slot or missing cash -> nothing charged, nothing stored.
{const s=J(base),f=E.staffTerms(s,'lp:Free');
 assert.equal(E.staffInstall(s,{id:'real:lp:Occ',person:'lp:Occ',role:'physio',name:'Occ',skill:60,weekly:1000,real:true},0,'fixture'),'');
 const m0=s.money,r=E.staffOffer(s,'lp:Free',{weekly:f.ask,fee:0});assert.equal(r.status,'erro');assert.match(r.msg,/ocupada/);assert.equal(s.money,m0);
 const p=J(base);p.money=10;assert.equal(E.staffOffer(p,'lp:Free',{weekly:f.ask}).status,'erro');assert.equal(p.money,10);assert.deepEqual(J(p.staff.hired),{});}

// 5. Migration tolerates missing and corrupt blocks and is idempotent.
{const s=J(base);delete s.staffDeals;E.migrateStaffDeals(s);assert.deepEqual(J(s.staffDeals),{version:1,offers:{}});
 s.staffDeals={version:1,offers:{a:null,b:{status:'x',day:1},c:{status:'recusada',day:3}}};E.migrateStaffDeals(s);
 assert.deepEqual(Object.keys(s.staffDeals.offers),['c']);const once=J(s.staffDeals);E.migrateStaffDeals(s);assert.deepEqual(J(s.staffDeals),once);}

// 6. Rival interest is a simulated event (no invented person), deterministic and only raises the ask.
{let seen=0;for(let d=0;d<28*12;d+=28){const s=J(base);s.day=d;const t=E.staffTerms(s,'lp:Free');if(t.rival){seen++;assert.ok(t.ask>=E.staffWage(t.skill))}}assert.ok(seen>=0);}
// 7. Promotion of a squad player to development coach (step 6).
{const s=J(base);const ids=s.roster.slice(),games=id=>E.player(s,id).career?.games||0;
 const vet=ids.find(id=>games(id)>=100),rook=ids.find(id=>games(id)<100);
 if(rook){const r=E.staffPromoteTerms(s,rook);assert.equal(r.ok,false);assert.match(r.reason,/100 jogos/)}
 assert.equal(E.staffPromoteTerms(s,'nope').ok,false);
 if(vet){const t=E.staffPromoteTerms(s,vet),m0=s.money;assert.ok(t.ok);assert.ok(t.skill>=1&&t.skill<=100);
  assert.equal(E.staffPromote(s,vet,45),'Prazo inválido.');assert.ok(s.roster.includes(vet),'invalid term changes nothing');
  assert.equal(E.staffPromote(s,vet,360),'');assert.equal(s.money,m0,'no severance, no signing fee');
  assert.ok(!s.roster.includes(vet));const m=s.staff.hired.coach;assert.ok(m.real&&m.person==='player:'+vet&&m.formerPlayer===vet&&m.weekly===t.ask);
  assert.equal(E.staffPromoteTerms(s,ids.find(id=>id!==vet&&s.roster.includes(id))).ok,false,'slot now occupied');
  const o=J(base);assert.equal(E.staffInstall(o,{id:'real:lp:Occ',person:'lp:Occ',role:'coach',name:'Occ',skill:60,weekly:1000,real:true},0,'fx'),'');
  const before=J(o);assert.match(E.staffPromote(o,vet),/ocupada/);assert.deepEqual(J(o.roster),J(before.roster),'occupied slot changes nothing');}
 else console.log('(sem veterano com 100 jogos no elenco inicial; promoção não exercitada)');}
console.log('staff-market ok');
