// Real-data integrity (plan 100 / 1.2): the invariants the game and the Ultimate pool rule (MSG-092) rely on, so a bad data import fails in CI instead of
// silently shrinking the pool or breaking a screen. Read-only; never fixes anything. Thresholds are floors with margin, not today's exact counts.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');
const D=c.window.NEXUS_REAL,P=D.players,T=D.teams,ROLES=['top','jungle','mid','adc','sup'],STAFF=['coach','analyst'];
const list=(a,n=8)=>a.slice(0,n).join(', ')+(a.length>n?' … (+'+(a.length-n)+')':'');
const dups=a=>{const s=new Set(),d=[];for(const x of a){if(s.has(x))d.push(x);s.add(x)}return d};
assert.equal(list(dups(P.map(p=>p.id))),'','player ids are unique');assert.equal(list(dups(T.map(t=>t.id))),'','team ids are unique');
const tid=new Set(T.map(t=>t.id));
assert.equal(list(P.filter(p=>p.team&&!tid.has(p.team)).map(p=>p.id+'->'+p.team)),'','players point at existing teams');
// teamLast is the NAME of the last club; it may be outside the 262-team catalogue (academies, trainee squads), which is real data, not an error. It only has to be text.
assert.equal(list(P.filter(p=>p.teamLast!=null&&(typeof p.teamLast!=='string'||!p.teamLast.trim())).map(p=>p.id)),'','teamLast is a non-empty name when present');
assert.equal(list(P.filter(p=>!p.name||typeof p.name!=='string').map(p=>p.id)),'','every player has a name');
assert.equal(list(T.filter(t=>!t.name).map(t=>t.id)),'','every team has a name');
assert.equal(list(P.filter(p=>![...ROLES,...STAFF].includes(p.role)).map(p=>p.id+':'+p.role)),'','valid roles');
// real facts stay real: an age comes from a birthdate or is null, never an estimate; formats are checked, not guessed
assert.equal(list(P.filter(p=>p.birthdate!=null&&!/^\d{4}-\d{2}-\d{2}/.test(String(p.birthdate))).map(p=>p.id)),'','birthdate is YYYY-MM-DD or empty');
assert.equal(list(P.filter(p=>p.contractEnd!=null&&!/^\d{4}(-\d{2}(-\d{2})?)?/.test(String(p.contractEnd))).map(p=>p.id)),'','contractEnd format');
assert.equal(list(P.filter(p=>p.history!=null&&!Array.isArray(p.history)).map(p=>p.id)),'','history is a list');
assert.equal(list(P.filter(p=>Array.isArray(p.history)&&p.history.some(x=>!x||typeof x!=='object'||!x.team)).map(p=>p.id)),'','every history entry names a team');
assert.equal(list(P.filter(p=>Array.isArray(p.traj)&&p.traj.some(x=>!Array.isArray(x)||x.length<3)).map(p=>p.id)),'','trajectory rows are [name, year, games, ...]');
assert.equal(list(P.filter(p=>p.rating!=null&&!(p.rating>=1&&p.rating<=99)).map(p=>p.id)),'','ratings in 1-99 when present');
// no media path may point outside the hosted folders (photos/ and logos/), and none is committed as a data URL
assert.equal(list(P.filter(p=>p.localPhotoPath&&!/^photos\//.test(p.localPhotoPath)).map(p=>p.id)),'','photo paths live under photos/');
assert.equal(list(T.filter(t=>t.localLogoPath&&!/^logos\//.test(t.localLogoPath)).map(t=>t.id)),'','logo paths live under logos/');
assert.equal(list(P.filter(p=>typeof p.photo==='string'&&/^data:/.test(p.photo)).map(p=>p.id)),'','no embedded images in the data');
// Ultimate pool floor (MSG-092 rule): players that can ever be eligible (current team or recorded history) per position, so the rule cannot empty a position
const hasHist=p=>(Array.isArray(p.history)&&p.history.length>0)||(Array.isArray(p.traj)&&p.traj.length>0);
for(const r of ROLES){const n=P.filter(p=>p.role===r&&(p.team||hasHist(p))).length;assert.ok(n>=150,'pool floor for '+r+': '+n+' (< 150)')}
assert.ok(T.length>=150&&P.length>=1200,'catalogue size floor: '+T.length+' teams, '+P.length+' people');
console.log('data-integrity: ok ('+P.length+' pessoas, '+T.length+' times)');
