// Hireable staff: migration, deterministic fictional market, hire/fire costs, payroll, unpaid departure, contract end,
// verifiable effects (coach development, physio fatigue) and no change at all when nobody is hired.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(withStaff){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js',...(withStaff?['staff.js']:[]),'sim-long.js'])run(f);
 return ctx.window.NexusEngine;
}
const E=load(true),E0=load(false);
const clone=o=>JSON.parse(JSON.stringify(o));
const play=(E,s,n,r)=>{for(let i=0;i<n;i++){s.training='mechanics';E.train(s);E.autoLine(s);E.draft(s);E.simulate(s,false,r)}};
const base=E.initial('paiN Gaming');E.autoLine(base);

// 1. Migration tolerates missing and corrupt blocks.
{const s=clone(base);delete s.staff;E.migrateStaff(s);assert.equal(s.staff.version,1);
 s.staff={version:1,hired:{coach:{id:1},bogus:{}},market:'x',unpaid:null,payDay:'?'};E.migrateStaff(s);
 assert.deepEqual(clone(s.staff.hired),{});assert.ok(Array.isArray(s.staff.market));assert.ok(Number.isFinite(s.staff.payDay));}

// 2. Market: deterministic, fictional, 3 per role, refreshes by period, salary grows with skill.
{const a=clone(base),b=clone(base),ia=E.staffInfo(a),ib=E.staffInfo(b);
 assert.deepEqual(clone(ia.market),clone(ib.market));assert.equal(ia.market.length,6);assert.ok(ia.market.every(m=>m.fictional&&m.skill>=45&&m.skill<=95));
 const sorted=[...ia.market].sort((x,y)=>x.skill-y.skill);assert.ok(sorted[0].weekly<=sorted.at(-1).weekly);
 a.day+=28;assert.notDeepEqual(clone(E.staffInfo(a).market.map(m=>m.id)),clone(ia.market.map(m=>m.id)));}

// 3. Hire, payroll, fire: money and ledger move exactly as stated.
{const s=clone(base),m=E.staffInfo(s).market.find(x=>x.role==='physio'),m0=s.money;
 assert.equal(E.hireStaff(s,m.id),'');assert.equal(s.money,m0-m.weekly*2);assert.equal(E.staffInfo(s).hired.physio.id,m.id);
 assert.match(E.hireStaff(s,E.staffInfo(s).market.find(x=>x.role==='physio').id),/ocupada/);
 const pay=s.staff.payDay;while(s.day<pay){s.training='rest';E.train(s)}
 assert.equal(s.career.ledger.filter(l=>l.label==='Comissão: '+m.name&&l.amount===-m.weekly).length,1,'exactly one weekly salary paid');
 const before=s.money;assert.equal(E.fireStaff(s,'physio'),'');assert.equal(s.money,before-m.weekly*4);assert.equal(E.staffInfo(s).hired.physio,undefined);
 assert.match(E.fireStaff(s,'physio'),/Ninguém/);}

// 4. Unpaid for two weeks -> leaves; contract end -> leaves; insufficient cash blocks hiring.
{const s=clone(base),m=E.staffInfo(s).market[0];E.hireStaff(s,m.id);s.money=0;
 for(let d=0;d<15;d++){s.training='rest';E.train(s)}
 assert.equal(Object.keys(E.staffInfo(s).hired).length,0,'left after unpaid weeks');assert.ok(s.log.some(x=>/salários atrasados/.test(x)));
 assert.match(E.hireStaff(s,E.staffInfo(s).market[0].id),/insuficiente/);
 const t=clone(base),n=E.staffInfo(t).market[0];E.hireStaff(t,n.id);t.staff.hired[n.role].until=t.day+3;t.money=1e9;
 for(let d=0;d<10;d++){t.training='rest';E.train(t)}assert.equal(Object.keys(t.staff.hired).length,0,'contract ended');}

// 5. Effects: physio cuts fatigue on training days; coach raises development; both explained.
{const a=clone(base),b=clone(base);for(const x of [a,b])x.money=1e9;
 const best=role=>E.staffInfo(a).market.filter(m=>m.role===role).sort((x,y)=>y.skill-x.skill)[0];
 const ph=best('physio');if(Math.floor((ph.skill-40)/25)>0){E.hireStaff(a,ph.id);for(const x of [a,b])for(let d=0;d<5;d++){x.training='mechanics';E.train(x)}
  const fat=x=>x.roster.reduce((n,id)=>n+(x.edits[id]?.fatigue||0),0);assert.ok(fat(a)<fat(b),'physio lowers fatigue');}
 assert.equal(E.devBoost(b),1);const c=clone(base);c.money=1e9;c.staff=undefined;E.staffInfo(c);
 c.staff.hired.coach={id:'t',role:'coach',name:'Teste',skill:90,weekly:1};assert.equal(E.devBoost(c),1.16);
 const d=clone(base);d.money=1e9;const r1=seed(3),r2=seed(3);play(E,c,4,r1);play(E,d,4,r2);
 const sum=x=>Object.values(x.growth?.delta||{}).reduce((n,v)=>n+v,0);assert.ok(sum(c)>sum(d),'coach raises development');
 assert.match(E.staffEffect('coach',90),/\+16%/);assert.match(E.staffEffect('physio',90),/−2/);}

// 6. Nobody hired: identical game to the build without staff.js (also after opening the staff screen).
{const a=clone(base),b=clone(base);E.staffInfo(a);play(E,a,4,seed(9));play(E0,b,4,seed(9));
 delete a.staff;assert.equal(JSON.stringify(a),JSON.stringify(b),'no staff = no change');}
// 7. Inbox: contract ending, salary late and departure, each once; no repeats after re-sync or reload.
{const s=clone(base),m=E.staffInfo(s).market[0];E.hireStaff(s,m.id);s.staff.hired[m.role].until=s.day+10;
 s.training='rest';E.train(s);
 const count=(x,re)=>E.inbox(x).filter(i=>re.test(i.id)).length;
 assert.equal(count(s,/^staff-end:/),1,'contract ending message');E.inboxSync(s);
 const re=clone(s);E.inboxSync(re);assert.equal(count(re,/^staff-end:/),1,'no repeat after reload');
 const u=clone(base),n=E.staffInfo(u).market[1];E.hireStaff(u,n.id);u.money=0;
 for(let d=0;d<8;d++){u.training='rest';E.train(u)}
 assert.equal(count(u,/^staff-unpaid:/),1,'salary late message');
 for(let d=0;d<8;d++){u.training='rest';E.train(u)}
 assert.equal(count(u,/^staff-ev:left:/),1,'departure message');
 const msg=E.inbox(u).find(i=>/^staff-ev:left:/.test(i.id));assert.equal(msg.fiction,true);assert.equal(msg.action.page,'staff');
 E.inboxSync(u);assert.equal(count(u,/^staff-ev:left:/),1);}
console.log('staff: migração, mercado fictício determinístico, contratação/salário/rescisão, atrasos, fim de contrato, efeitos e neutralidade ok');
