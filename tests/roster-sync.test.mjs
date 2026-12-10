// Roster collector transforms (no network): mapping, idempotent merge, batch cursor, serialisation, validation.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
import {toEntry,merge,nextBatch,quoted,mapRole,day,emptyData,toScript,fromScript} from '../tools/roster-sync-lib.mjs';
const J=x=>JSON.parse(JSON.stringify(x));
const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../roster-base.js',import.meta.url),'utf8'),ctx);const N=ctx.NexusRosters;
assert.equal(mapRole('Bot'),'adc');assert.equal(mapRole('Support;Mid'),'sup');assert.equal(mapRole('Head Coach'),'coach');assert.equal(mapRole(''),'staff');
assert.equal(day('2026-11-20 00:00:00'),'2026-11-20');assert.equal(day('ontem'),null);
const t='2026-12-02T00:00:00Z';
const join=toEntry({Player:'Fictício A',Team:'Time X',Date_Sort:'2026-11-20',Direction:'Join',RolesIngame:'Mid',RosterChangeId:'1'},t);
const leave=toEntry({Player:'Fictício B',Team:'Time X',Date_Sort:'2026-11-21',Direction:'Leave',RolesIngame:'Bot',RosterChangeId:'2'},t);
const coach=toEntry({Player:'Técnico C',Team:'Time X',Date_Sort:'2026-11-22',Direction:'Join',Roles:'Head Coach',RosterChangeId:'3'},t);
assert.equal(join.status,'NAO_VERIFICADO');assert.equal(join.slot,'indefinido');assert.equal(join.direction,'entrada');assert.equal(join.role,'mid');
assert.equal(leave.direction,'saida');assert.equal(coach.slot,'comissao');
assert.equal(join.source.url,'https://lol.fandom.com/wiki/Fict%C3%ADcio_A');
// Real Cargo responses name the field 'Date Sort' (space): the first CI run dropped every row because of it.
assert.equal(toEntry({Player:'P',Team:'X','Date Sort':'2026-11-20',Direction:'Join',RolesIngame:'Top',RosterChangeId:'9'},t).effective,'2026-11-20');
assert.equal(toEntry({Player:'',Team:'X',Date_Sort:'2026-11-20'},t),null);assert.equal(toEntry({Player:'P',Team:'X',Date_Sort:'?'},t),null);
// Idempotent merge; a reviewed entry is never downgraded by a later collection.
let list=merge([],[join,leave,coach]);assert.equal(list.length,3);
assert.deepEqual(J(merge(list,[join,leave,coach])),J(list));
const reviewed=list.map(e=>e.id===join.id?{...e,status:'CONFIRMADO',slot:'titular',source:{name:'Anúncio do clube',url:'https://example.org/a',published:'2026-11-20'}}:e);
assert.equal(merge(reviewed,[join]).find(e=>e.id===join.id).status,'CONFIRMADO');
// Cursor: at most 5 teams per run, then restart the cycle.
const teams=['A','B','C','D','E','F','G'];
assert.deepEqual(nextBatch(teams,[],9),{batch:['A','B','C','D','E'],restart:false});
assert.deepEqual(nextBatch(teams,['A','B','C','D','E'],5),{batch:['F','G'],restart:false});
assert.deepEqual(nextBatch(teams,teams,5),{batch:['A','B','C','D','E'],restart:true});
assert.throws(()=>quoted('a"b'));assert.equal(quoted('LOUD'),'"LOUD"');
// Serialisation round trip and validation of the produced data.
const d=emptyData();d.seasons['2027']={regions:{Brazil:{asOf:'2026-12-02',entries:list}}};
assert.deepEqual(fromScript(toScript(d)),J(d));
assert.deepEqual(J(N.validate(d)),[]);
// Confirmed-only starting roster ignores unverified entries; departures never enter the roster.
assert.deepEqual(J(N.confirmedRoster('2027','Brazil',d)),{});
assert.equal(N.marketFeed('2027','Brazil',d).length,3);
// A confirmation with an undefined slot is rejected.
const badC={schema:1,seasons:{'2027':{regions:{Brazil:{entries:[{...join,status:'CONFIRMADO',source:{url:'https://example.org',published:'2026-11-20'}}]}}}}};
assert.ok(N.validate(badC).some(e=>/exige titular/.test(e)));
// The shipped roster-data.js parses and validates.
const shipped=fromScript(readFileSync(new URL('../roster-data.js',import.meta.url),'utf8'));
assert.deepEqual(J(N.validate(shipped)),[]);
console.log('roster-sync ok');
