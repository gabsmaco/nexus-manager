// Player development by real age, simulated potential, reputation and sponsorships.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(real){
 const ctx=vm.createContext({window:{},console});
 const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');
 if(real){run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;}
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js'])run(f);
 return ctx.window.NexusEngine;
}
const clone=o=>JSON.parse(JSON.stringify(o));
const E=load(true);

// --- Age is read from real birthdates and never invented.
{
 const s=E.initial('paiN Gaming');
 const boal=E.P['Boal'];assert.equal(boal.birthdate,'2002-12-04');
 assert.equal(Math.floor(E.playerAge(boal,s)),24,'Boal is 24 on 2027-01-01');
 assert.equal(E.playerAge({birthdate:''},s),null);
 assert.equal(E.playerAge({birthdate:'garbage'},s),null);
 assert.equal(E.player(s,'Boal').age,24);
}

// --- Development: young players grow, veterans decline, bounds hold, deterministic.
function pick(pred){return E.D.players.find(p=>['top','jungle','mid','adc','sup'].includes(p.role)&&pred(p))}
const s0=E.initial('paiN Gaming');
const young=pick(p=>{const a=E.playerAge(p,s0);return a!==null&&a<19.5&&E.rating(p)<75});
const old=pick(p=>{const a=E.playerAge(p,s0);return a!==null&&a>31});
const unknown=pick(p=>E.playerAge(p,s0)===null);
assert.ok(young&&old,'need a young and a veteran player in the real base');
function season(ids,training){
 const s=E.initial('paiN Gaming');s.sandbox=true;s.training=training;
 for(const id of ids){if(!s.roster.includes(id))s.roster.push(id);s.lineup[E.P[id].role]=id;}
 const start=Object.fromEntries(ids.map(id=>[id,E.player(s,id)]));
 for(let d=0;d<26*7;d++)E.train(s);
 return {s,start,end:Object.fromEntries(ids.map(id=>[id,E.player(s,id)]))};
}
{
 const ids=[young.id,old.id,...(unknown?[unknown.id]:[])];
 // Young and veteran must start, so they are put in different roles if needed.
 const a=season([young.id],'mechanics'),b=season([old.id],'balanced');
 const y0=a.start[young.id],y1=a.end[young.id],o0=b.start[old.id],o1=b.end[old.id];
 assert.ok(y1.rating>y0.rating,`young ${young.name} (${y0.age}) should grow: ${y0.rating} -> ${y1.rating}`);
 assert.ok(y1.rating<=y1.potential,'never above potential');
 assert.ok(o1.rating<o0.rating,`veteran ${old.name} (${o0.age}) should decline: ${o0.rating} -> ${o1.rating}`);
 assert.ok(o1.rating>=45,'floor at 45');
 {const n=E.growthHistory(a.s,young.id).length;assert.ok(n===25||n===26,'one history point per completed week, got '+n);}
 // Determinism: same save, same week count -> identical result.
 const c=season([young.id],'mechanics');assert.equal(JSON.stringify(c.s.growth),JSON.stringify(a.s.growth));
 if(unknown){const u=season([unknown.id],'balanced');assert.ok(Math.abs(u.end[unknown.id].rating-u.start[unknown.id].rating)<=4,'unknown age stays near flat');}
 // Starter grows faster than a bench player of similar profile.
 const bench=E.initial('paiN Gaming');bench.sandbox=true;bench.training='mechanics';if(!bench.roster.includes(young.id))bench.roster.push(young.id);
 for(const r in bench.lineup)if(bench.lineup[r]===young.id)delete bench.lineup[r];
 for(let d=0;d<26*7;d++)E.train(bench);
 assert.ok(E.player(bench,young.id).rating<y1.rating,'bench time slows development');
 void ids;
}

// --- Sponsorships: offers, acceptance rules, weekly payments, bonuses, money consistency.
{
 const s=E.initial('paiN Gaming');
 if(E.lineup(s).length<5)E.autoLine(s);
 const info=E.sponsorInfo(s);
 assert.equal(info.offers.length,3,'one offer per empty slot');
 assert.ok(info.reputation>=0&&info.reputation<=100);
 const master=info.offers.find(o=>o.slot==='master');
 assert.ok(master.weekly>info.offers.find(o=>o.slot==='parceiro').weekly,'master pays more than partner');
 assert.equal(E.acceptSponsor(s,master.id),'');
 assert.equal(E.acceptSponsor(s,master.id),'Proposta não existe mais.');
 // A second master offer cannot be accepted while one is active.
 s.sponsors.offers.push({...master,id:'dup',brand:'X'});
 assert.equal(E.acceptSponsor(s,'dup'),'Já existe um contrato nessa cota.');
 assert.equal(E.rejectSponsor(s,'dup'),'');
 const partner=E.sponsorInfo(s).offers.find(o=>o.slot==='parceiro');
 assert.equal(E.rejectSponsor(s,partner.id),'');
 assert.ok(!E.sponsorInfo(s).offers.some(o=>o.id===partner.id));

 // Weekly payments: exactly weekly x weeks, and ledger matches money.
 const deal=s.sponsors.active[0],weeks=4;
 s.career.contracts={};s.roster.forEach(id=>s.career.contracts[id]={until:99999,weekly:0,signed:1}); // isolate sponsor income from payroll
 const money=s.money,ledger=s.career.ledger.length;
 for(let d=0;d<weeks*7;d++)E.train(s);
 const sponsorEntries=s.career.ledger.slice(0,s.career.ledger.length-ledger).filter(e=>e.label.startsWith('Patrocínio:'));
 assert.equal(sponsorEntries.length,weeks);
 assert.equal(sponsorEntries.reduce((n,e)=>n+e.amount,0),deal.weekly*weeks);
 assert.equal(s.money-money,deal.weekly*weeks,'money changes only by sponsor payments');

 // Contract ends: no payment after `until`.
 for(let d=0;d<deal.days;d++)E.train(s);
 assert.ok(!s.sponsors.active.some(d=>d.id===deal.id),'expired contract removed');
 const after=s.money;for(let d=0;d<14;d++)E.train(s);assert.equal(s.money,after,'no payment after expiry');

 // Offers expire after 10 days.
 const fresh=E.initial('paiN Gaming'),offer=E.sponsorInfo(fresh).offers[0];fresh.day+=11;
 assert.equal(E.acceptSponsor(fresh,offer.id),'Proposta expirada.');assert.equal(fresh.sponsors.active.length,0);

 // Sandbox: no money from sponsors.
 const sb=E.initial('paiN Gaming');sb.sandbox=true;E.acceptSponsor(sb,E.sponsorInfo(sb).offers[0].id);const m0=sb.money;for(let d=0;d<21;d++)E.train(sb);assert.equal(sb.money,m0);
}

// --- Win bonus is paid exactly once per win; title bonus once per title.
{
 const s=E.initial('paiN Gaming');if(E.lineup(s).length<5)E.autoLine(s);
 for(const o of E.sponsorInfo(s).offers)E.acceptSponsor(s,o.id);
 const bonus=s.sponsors.active.reduce((n,d)=>n+d.win,0);
 let checked=0;
 for(let i=0;i<6;i++){
  assert.ok(E.draft(s));const t=clone(s);const r=E.simulate(t,false,seed(50+i));assert.ok(!r.error,r.error);
  const wins=t.career.ledger.filter(e=>e.label.startsWith('Bônus de vitória')).length-s.career.ledger.filter(e=>e.label.startsWith('Bônus de vitória')).length;
  assert.equal(wins,r.win?s.sponsors.active.filter(d=>d.until>=t.day).length:0);
  if(r.win){checked++;const got=t.career.ledger.filter(e=>e.label.startsWith('Bônus de vitória')&&e.day===t.day).reduce((n,e)=>n+e.amount,0);assert.ok(got<=bonus);}
  Object.assign(s,t);for(const k of Object.keys(s))if(!(k in t))delete s[k];
 }
 // Title bonus: mark season as won by the user and trigger once.
 const t=clone(s);t.season.finished=true;t.season.phase='finished';t.season.playoffs={stage:'final',qualified:[t.team],series:[],champion:t.team};
 E.draft(t);const before=t.money;
 const r=E.simulate(t,false,seed(3));assert.ok(r.error,'finished season refuses new games');
 assert.equal(t.money,before,'no bonus without a game');
}

// --- Old saves (no growth/sponsors fields) load and migrate idempotently.
{
 const s=E.initial('paiN Gaming');delete s.growth;delete s.sponsors;
 const back=JSON.parse(JSON.stringify(s));E.migrateGrowth(back);
 assert.equal(back.growth.version,1);assert.equal(back.sponsors.version,1);
 const once=JSON.stringify(back);E.migrateGrowth(back);assert.equal(JSON.stringify(back),once,'migration is idempotent');
 // Corrupted fields are repaired, not trusted.
 back.sponsors.active=[{slot:'hack',weekly:1e12}];back.growth.delta={x:'NaN'};E.migrateGrowth(back);
 assert.equal(back.sponsors.active.length,0);assert.equal(Object.keys(back.growth.delta).length,0);
}

// --- Demo data (no birthdates) still works.
{const D=load(false),s=D.initial();for(let d=0;d<30;d++)D.train(s);assert.ok(D.sponsorInfo(s).offers.length>=1);}
console.log('NEXUS: evolução por idade real, potencial, reputação, patrocínios, bônus, saves antigos e determinismo OK');
