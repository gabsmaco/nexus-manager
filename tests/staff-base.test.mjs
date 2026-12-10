// Real coaching-staff base: validation rules, status semantics, simulated attributes (fictitious sample people).
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const J=x=>JSON.parse(JSON.stringify(x));
const load=extra=>{const c=vm.createContext({...extra});c.window=c;for(const f of ['staff-data.js','staff-base.js'])vm.runInContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),c);return c.NexusStaff};
const S=load({});
// Shipped data is valid (empty until the collector runs).
assert.deepEqual(J(S.validate(S.data)),[]);
const src={name:'Anúncio do clube',url:'https://example.org/a',published:'2026-11-20'};
const ok={schema:1,people:{
 'lp:A':{id:'lp:A',nick:'Fictício A',name:null,roles:['head'],region:'Brazil',status:'EMPREGADO',team:'Time X',source:src,history:[{team:'Time Y',role:'assistant',from:'2021-01-01',to:'2023-12-31'},{team:'Time X',role:'head',from:'2024-01-10',to:null}]},
 'lp:B':{id:'lp:B',nick:'Fictício B',roles:['analyst'],region:'Brazil',status:'LIVRE_CONFIRMADO',team:null,source:src,history:[{team:'Time Z',role:'analyst',from:'2025-06-01',to:'2026-11-18'}]},
 'lp:C':{id:'lp:C',nick:'Fictício C',roles:['strategic'],region:'Brazil',status:'DESCONHECIDO',history:[{team:'Time W',role:'strategic',from:'2026-03-01',to:'2026-11-01'}]}}};
assert.deepEqual(J(S.validate(ok)),[]);
// Free agents: only LIVRE_CONFIRMADO, never DESCONHECIDO.
assert.deepEqual(J(S.freeAgents(ok).map(p=>p.id)),['lp:B']);
const bad=(patch,re)=>{const d=J(ok);Object.assign(d.people['lp:A'],patch);assert.ok(S.validate(d).some(e=>re.test(e)),re)};
bad({status:'EMPREGADO',team:null},/exige equipe/);
bad({history:[{team:'Time X',role:'head',from:'2024-01-10',to:null},{team:'Time Q',role:'analyst',from:'2025-01-01',to:null}]},/simultâneos/);
bad({status:'LIVRE_CONFIRMADO',team:null},/vínculo aberto/);
bad({source:null},/exige fonte/);
bad({weekly:5000},/salário real/);
bad({roles:['wizard']},/funções/);
bad({status:'TALVEZ'},/situação/);
// Corrupted input never throws.
assert.deepEqual(J(S.validate(null)),['people ausente']);assert.ok(S.validate({people:{x:5}}).length>0);
// Simulated attributes: deterministic, 1-100, labelled, confidence by history.
const a=S.attributes(ok.people['lp:A']),b=S.attributes(ok.people['lp:B']);
assert.equal(a.simulated,true);assert.deepEqual(J(S.attributes(ok.people['lp:A'])),J(a));
for(const v of [...Object.values(a.values),...Object.values(b.values)])assert.ok(v>=1&&v<=100);
assert.equal(a.confidence,'média');assert.equal(b.confidence,'baixa');
assert.ok(a.values.experience>b.values.experience,'longer documented history => more experience');
assert.ok(b.values.analysis>b.values.management,'analyst specialty');
assert.equal(S.attributes(null),null);
// Calibration: seniority amplifies the role's specialty; it does not make a long-tenured performance coach a better
// drafter than a head coach (regression from the first real batch).
const perf={id:'lp:P',roles:['performance'],history:[{team:'T',role:'performance',from:'2020-12-01',to:null}]},head={id:'lp:H',roles:['head'],history:[{team:'U',role:'head',from:'2024-06-01',to:null}]};
assert.ok(S.attributes(head).values.draft>S.attributes(perf).values.draft);
assert.ok(S.attributes(perf).values.training>S.attributes(head).values.training);
// Screen helpers: filters, ordering, comparison (fictitious people from ok).
{const ids=x=>J(x.map(p=>p.id));
assert.deepEqual(ids(S.query({},ok)),['lp:A','lp:B','lp:C']);
assert.deepEqual(ids(S.query({role:'analyst'},ok)),['lp:B']);
assert.deepEqual(ids(S.query({status:'DESCONHECIDO'},ok)),['lp:C']);
assert.deepEqual(ids(S.query({q:'time y'},ok)),['lp:A']);
assert.deepEqual(ids(S.query(null,ok)),['lp:A','lp:B','lp:C']);
const c=S.compare(['lp:A','lp:B','lp:A','lp:X','lp:C'],ok);assert.equal(c.people.length,3);assert.deepEqual(J(c.best.experience),['lp:A']);
assert.equal(S.compare('x',ok).people.length,0);assert.deepEqual(J(S.teams(ok)),['Time X']);
assert.ok(S.query({}).length>50,'shipped base has the collected people');}
console.log('staff-base ok');

// same wiki page written with a lower-case first letter: one person, old id still resolves; other case pairs stay apart
{const h=(team,from,to)=>({team,role:'analyst',from,to});
 const mk=(id,hist)=>({id,nick:id.slice(3),roles:['analyst'],status:'DESCONHECIDO',history:hist});
 const d=S.samePage({schema:1,people:{'lp:abc':mk('lp:abc',[h('X','2022-01-01','2023-01-01')]),'lp:Abc':mk('lp:Abc',[h('Y','2024-01-01',null)]),'lp:De':mk('lp:De',[]),'lp:dE':mk('lp:dE',[])}});
 assert.deepEqual(Object.keys(d.people).sort(),['lp:Abc','lp:De','lp:dE']);
 assert.equal(S.byId('lp:abc',d),d.people['lp:Abc']);assert.equal(d.people['lp:Abc'].history.map(x=>x.team).join(),'X,Y');
 assert.equal(S.people(S.data).filter(p=>p.nick.toLowerCase()==='lanterninho').length<=1,true);}
console.log('staff same page: ok');
