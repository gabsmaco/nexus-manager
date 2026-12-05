// Staff collector transforms (no network): role mapping, events, history rebuild, conservative status, reviews.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
import {mapStaffRole,toEvent,buildPeople,nickOf,emptyStaff,toStaffScript,fromStaffScript} from '../tools/staff-sync-lib.mjs';
const J=x=>JSON.parse(JSON.stringify(x));
const ctx=vm.createContext({});ctx.window=ctx;vm.runInContext(readFileSync(new URL('../staff-base.js',import.meta.url),'utf8'),ctx);const S=ctx.NexusStaff;
assert.equal(mapStaffRole('Head Coach'),'head');assert.equal(mapStaffRole('Coach'),'head');assert.equal(mapStaffRole('Strategic Coach'),'strategic');
assert.equal(mapStaffRole('Positional Coach'),'positional');assert.equal(mapStaffRole('Data Analyst'),'analyst');assert.equal(mapStaffRole('Team Manager'),'manager');
assert.equal(mapStaffRole('Mid'),null);assert.equal(mapStaffRole(''),null);
assert.equal(nickOf('Maestro (Lucas Pierre)'),'Maestro');
const ev=(id,player,team,date,dir,roles='Head Coach')=>toEvent({RosterChangeId:id,Player:player,Team:team,'Date Sort':date,Direction:dir,Roles:roles});
assert.equal(ev('x','P','T','2026-01-01','Join','Mid'),null,'players are not staff');
const events={};for(const e of [
 ev('1','Fict A','Time Y','2021-01-01','Join','Assistant Coach'),ev('2','Fict A','Time Y','2023-12-31','Leave','Assistant Coach'),ev('3','Fict A','Time X','2024-01-10','Join'),
 ev('4','Fict B','Time Z','2025-06-01','Join','Analyst'),ev('5','Fict B','Time Z','2026-11-18','Leave','Analyst'),
 ev('6','Fict C','Time Q','2026-11-20','Leave'), // leave without a known join
 ev('7','Fict D','Time 1','2024-01-01','Join'),ev('8','Fict D','Time 2','2025-01-01','Join') // missing leave
])events[e.id]=e;
const people=buildPeople(events);
const A=people['lp:Fict A'],B=people['lp:Fict B'],D=people['lp:Fict D'];
assert.equal(A.status,'EMPREGADO');assert.equal(A.team,'Time X');assert.equal(A.verified,false);assert.deepEqual(J(A.roles).sort(),['assistant','head']);
assert.equal(B.status,'DESCONHECIDO','left a club: unknown, never free');assert.equal(B.team,null);
assert.equal(people['lp:Fict C'],undefined,'no invented start date');
assert.equal(D.team,'Time 2');assert.equal(D.history[0].to,'2025-01-01');assert.equal(D.history[0].inferred,true);
// Idempotent and valid.
assert.deepEqual(J(buildPeople(events)),J(people));
const data={...emptyStaff(),people};assert.deepEqual(J(S.validate(data)),[]);
assert.equal(S.freeAgents(data).length,0,'collected data never yields free agents');
// Manual review wins and is marked verified.
const reviewed={'lp:Fict B':{status:'LIVRE_CONFIRMADO',team:null,source:{name:'Anúncio',url:'https://example.org/b',published:'2026-11-18'}}};
const R=buildPeople(events,reviewed)['lp:Fict B'];assert.equal(R.status,'LIVRE_CONFIRMADO');assert.equal(R.verified,true);
assert.deepEqual(J(S.validate({people:buildPeople(events,reviewed)})),[]);
// Serialisation round trip; the shipped staff-data.js parses and validates.
assert.deepEqual(J(fromStaffScript(toStaffScript(data))),J(data));
assert.deepEqual(J(S.validate(fromStaffScript(readFileSync(new URL('../staff-data.js',import.meta.url),'utf8')))),[]);
console.log('staff-sync ok');
