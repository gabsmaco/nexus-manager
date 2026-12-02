// Roster base: schema validation, confirmed-only starting rosters, rumours kept out of the lineup.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../roster-base.js',import.meta.url),'utf8'),ctx);
const N=ctx.NexusRosters;const J=x=>JSON.parse(JSON.stringify(x));
// The shipped base has no invented entries and is valid.
assert.deepEqual(J(N.validate(N.data)),[]);
assert.equal(Object.keys(N.data.seasons).length,0,'nenhuma temporada preenchida sem revisão');
const src={name:'Anúncio oficial do clube',url:'https://example.org/anuncio',published:'2026-11-20'};
const sample={schema:1,seasons:{'2027':{regions:{Brazil:{asOf:'2026-12-02',entries:[
 {team:'Time A',player:'P1',role:'top',slot:'titular',status:'CONFIRMADO',source:src},
 {team:'Time A',player:'P2',role:'jungle',slot:'titular',status:'CONFIRMADO',source:src},
 {team:'Time A',player:'P3',role:'mid',slot:'titular',status:'RUMOR',source:{name:'Rede social'}},
 {team:'Time A',player:'P4',role:'adc',slot:'titular',status:'REPORTADO',source:{name:'Portal',url:'https://example.org/r'}},
 {team:'Time A',player:'C1',role:'coach',slot:'comissao',status:'CONFIRMADO',source:src}]}}}}};
assert.deepEqual(J(N.validate(sample)),[]);
const roster=N.confirmedRoster('2027','Brazil',sample);
assert.deepEqual(JSON.parse(JSON.stringify(roster['Time A'])),{titular:{top:'P1',jungle:'P2'},reserva:[],comissao:['C1']},'rumor e reportado não entram no elenco inicial');
const feed=N.marketFeed('2027','Brazil',sample);
assert.deepEqual(J(feed.map(x=>x.status)),['RUMOR','REPORTADO']);
assert.deepEqual(JSON.parse(JSON.stringify(N.coverage('2027',sample))),{Brazil:{teams:1,complete:0,pending:2}});
// Validation catches confirmations without evidence, bad enums and corrupted input, without throwing.
const bad={schema:1,seasons:{'2027':{regions:{Brazil:{entries:[{team:'X',player:'Y',role:'mid',slot:'titular',status:'CONFIRMADO',source:{url:'http://inseguro'}},{team:'X',player:'Z',role:'meio',slot:'banco',status:'TALVEZ'},null]}}}}};
const errs=N.validate(bad);
assert.ok(errs.some(e=>/CONFIRMADO exige fonte/.test(e)));assert.ok(errs.some(e=>/role inválido/.test(e)));assert.ok(errs.some(e=>/slot inválido/.test(e)));assert.ok(errs.some(e=>/status inválido/.test(e)));assert.ok(errs.some(e=>/entrada inválida/.test(e)));
for(const x of [null,undefined,42,'x',{},{schema:1},{schema:1,seasons:{'2027':null}}])assert.ok(Array.isArray(N.validate(x)));
assert.deepEqual(JSON.parse(JSON.stringify(N.confirmedRoster('2027','Brazil',null))),{});
console.log('rosters ok');
