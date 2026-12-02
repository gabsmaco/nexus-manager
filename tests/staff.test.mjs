// Club staff (real professionals only): migration, legacy generated members (no wage, no effect, explicit free
// removal), no generated market, atomic install, payroll, unpaid departure, contract end, effects, neutrality, inbox.
// The professionals below are test fixtures only; the playable market never contains fictional people.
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

const fx=(role,skill=70,n='')=>({id:`real:lp:Fx${role}${n}`,person:`lp:Fx${role}${n}`,role,name:`Fixture ${role}${n}`,skill,weekly:E.staffWage(skill),real:true});
const hire=(s,role,skill,n)=>{const m=fx(role,skill,n);return [E.staffInstall(s,m,m.weekly*2,'Contratação: '+m.name),m]};

// 2. No generated candidates, ever; old hire API refuses; generated members cannot be installed.
{const s=clone(base),q=E.staffInfo(s);assert.deepEqual(clone(q.market),[]);s.day+=28*5;assert.deepEqual(clone(E.staffInfo(s).market),[]);
 assert.match(E.hireStaff(s,'st-0-coach-0'),/reais/);
 assert.match(E.staffInstall(s,{id:'st-1',role:'coach',name:'Gerado',skill:80,weekly:1},0,'x'),/reais/);
 assert.deepEqual(clone(s.staff.hired),{});}

// 3. Legacy save with generated professionals: flagged, no wage, no effect, explicit free removal, slot reusable.
{const s=clone(base);s.money=1e6;s.staff={version:1,hired:{coach:{id:'st-3-coach-1',role:'coach',name:'Gabriela Siqueira',skill:95,weekly:5000,fictional:true,hired:1,until:999},physio:{id:'st-3-physio-0',role:'physio',name:'Carla Moura',skill:90,weekly:4000,fictional:true,hired:1,until:999}},market:[{id:'st-3-coach-2',role:'coach',name:'X',skill:60,weekly:1}],period:3,payDay:s.day+1,unpaid:{coach:1},seq:0};
 const q=E.staffInfo(s);assert.deepEqual(clone(q.market),[]);assert.deepEqual(clone(q.legacy).sort(),['coach','physio']);assert.equal(q.weekly,0);
 assert.equal(E.devBoost(s),1,'legacy coach has no effect');const m0=s.money;
 for(let d=0;d<15;d++){s.training='rest';E.train(s)}
 assert.equal((s.career?.ledger||[]).filter(l=>/^Comissão:/.test(l.label)).length,0,'legacy members never charge wages');assert.equal(Object.keys(s.staff.hired).length,2,'and never leave on their own');
 const once=JSON.stringify(s.staff);E.migrateStaff(s);assert.equal(JSON.stringify(s.staff),once,'migration idempotent');
 const [err]=hire(s,'coach');assert.match(err,/fictício/);const m1=s.money;
 assert.equal(E.removeLegacyStaff(s,'coach'),'');assert.equal(s.money,m1,'removal is free');assert.equal(E.fireStaff(s,'physio'),'');assert.equal(s.money,m1,'fire on legacy = free removal');
 assert.match(E.removeLegacyStaff(s,'coach'),/Nenhum/);assert.equal(hire(s,'coach')[0],'');}

// 4. Install, payroll, duplicates, fire: money and ledger move exactly as stated.
{const s=clone(base),m0=s.money;const [err,m]=hire(s,'physio');
 assert.equal(err,'');assert.equal(s.money,m0-m.weekly*2);assert.equal(E.staffInfo(s).hired.physio.person,m.person);
 assert.match(hire(s,'physio',60,'b')[0],/ocupada/);
 assert.match(E.staffInstall(s,{...m,role:'coach'},0,'dup'),/já está/,'same person cannot hold two slots');
 const pay=s.staff.payDay;while(s.day<pay){s.training='rest';E.train(s)}
 assert.equal(s.career.ledger.filter(l=>l.label==='Comissão: '+m.name&&l.amount===-m.weekly).length,1,'exactly one weekly salary paid');
 assert.equal(E.staffInfo(s).weekly,m.weekly);
 const before=s.money;assert.equal(E.fireStaff(s,'physio'),'');assert.equal(s.money,before-m.weekly*4);assert.equal(E.staffInfo(s).hired.physio,undefined);
 assert.match(E.fireStaff(s,'physio'),/Ninguém/);
 const p=clone(base);p.money=10;assert.match(hire(p,'coach')[0],/insuficiente/);assert.equal(p.money,10);assert.deepEqual(clone(p.staff.hired),{});}

// 5. Unpaid for two weeks -> leaves; contract end -> leaves.
{const s=clone(base);hire(s,'coach');s.money=0;
 for(let d=0;d<15;d++){s.training='rest';E.train(s)}
 assert.equal(Object.keys(E.staffInfo(s).hired).length,0,'left after unpaid weeks');assert.ok(s.log.some(x=>/salários atrasados/.test(x)));
 const t=clone(base);t.money=1e9;hire(t,'coach');t.staff.hired.coach.until=t.day+3;
 for(let d=0;d<10;d++){t.training='rest';E.train(t)}assert.equal(Object.keys(t.staff.hired).length,0,'contract ended');}

// 6. Effects: physio cuts fatigue on training days; coach raises development; both explained.
{const a=clone(base),b=clone(base);for(const x of [a,b])x.money=1e9;hire(a,'physio',90);
 for(const x of [a,b])for(let d=0;d<5;d++){x.training='mechanics';E.train(x)}
 const fat=x=>x.roster.reduce((n,id)=>n+(x.edits[id]?.fatigue||0),0);assert.ok(fat(a)<fat(b),'physio lowers fatigue');
 assert.equal(E.devBoost(b),1);const c=clone(base);c.money=1e9;hire(c,'coach',90);assert.equal(E.devBoost(c),1.16);
 const d=clone(base);d.money=1e9;play(E,c,4,seed(3));play(E,d,4,seed(3));
 const sum=x=>Object.values(x.growth?.delta||{}).reduce((n,v)=>n+v,0);assert.ok(sum(c)>sum(d),'coach raises development');
 assert.match(E.staffEffect('coach',90),/\+16%/);assert.match(E.staffEffect('physio',90),/−2/);}

// 7. Nobody hired: identical game to the build without staff.js (also after opening the staff screen).
{const a=clone(base),b=clone(base);E.staffInfo(a);play(E,a,4,seed(9));play(E0,b,4,seed(9));
 delete a.staff;assert.equal(JSON.stringify(a),JSON.stringify(b),'no staff = no change');}

// 8. Inbox: contract ending, salary late, departure and legacy removal, each once; no repeats after re-sync or reload.
{const s=clone(base);s.money=1e9;hire(s,'coach');s.staff.hired.coach.until=s.day+10;
 s.training='rest';E.train(s);
 const count=(x,re)=>E.inbox(x).filter(i=>re.test(i.id)).length;
 assert.equal(count(s,/^staff-end:/),1,'contract ending message');E.inboxSync(s);
 const re=clone(s);E.inboxSync(re);assert.equal(count(re,/^staff-end:/),1,'no repeat after reload');
 const u=clone(base);hire(u,'physio');u.money=0;
 for(let d=0;d<8;d++){u.training='rest';E.train(u)}
 assert.equal(count(u,/^staff-unpaid:/),1,'salary late message');
 for(let d=0;d<8;d++){u.training='rest';E.train(u)}
 assert.equal(count(u,/^staff-ev:left:/),1,'departure message');
 const msg=E.inbox(u).find(i=>/^staff-ev:left:/.test(i.id));assert.equal(msg.action.page,'crew');
 E.inboxSync(u);assert.equal(count(u,/^staff-ev:left:/),1);
 const l=clone(base);l.staff={version:1,hired:{coach:{id:'st-1',role:'coach',name:'Gerado',skill:80,weekly:1}}};E.migrateStaff(l);E.inboxSync(l);
 assert.equal(count(l,/^staff-legacy:/),1,'legacy removal message');E.inboxSync(l);assert.equal(count(l,/^staff-legacy:/),1);}
// 9. Delegation (step 5): no coach -> unchanged thresholds; an active real coach sets them by level; legacy never decides.
{const s=clone(base);s.money=1e9;assert.deepEqual(clone(E.staffThresholds(s)),{rest:55,prof:80,by:null});
 const set=f=>{for(const id of s.roster){s.edits[id]=s.edits[id]||{};s.edits[id].fatigue=f}};
 set(50);assert.notEqual(E.staffFocus(s).focus,'rest','no coach: 50 is below the default rest threshold');
 hire(s,'coach',90);const t=E.staffThresholds(s);assert.deepEqual(clone(t),{rest:47,prof:88,by:'Fixture coach'});
 assert.equal(E.staffFocus(s).focus,'rest');assert.match(E.staffFocus(s).reason,/^Decisão de Fixture coach: /);
 const w=clone(base);w.money=1e9;hire(w,'coach',30);assert.deepEqual(clone(E.staffThresholds(w)),{rest:59,prof:76,by:'Fixture coach'},'weak coach: later rest, lower bar');
 const b=clone(base);hire(b,'coach',100);assert.deepEqual(clone(E.staffThresholds(b)),{rest:45,prof:90,by:'Fixture coach'},'bounded');
 const l=clone(base);l.staff={version:1,hired:{coach:{id:'st-1',role:'coach',name:'Gerado',skill:99,weekly:1}}};E.migrateStaff(l);
 assert.equal(E.staffThresholds(l).by,null,'legacy generated member never decides');
 const r1=clone(s),r2=clone(s);assert.deepEqual(clone(E.staffFocus(r1)),clone(E.staffFocus(r2)),'deterministic');}
console.log('staff: só profissionais reais, legado fictício sem custo nem efeito, contratação atômica, folha, rescisão, duplicidade, atrasos, fim de contrato, efeitos, neutralidade e mensagens e delegação ok');
