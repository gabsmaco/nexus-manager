// P1-3 (MSG-101/105): a reserve clearly better than the starter of his position is flagged at once, with a one-click swap; no repeat after the answer; a stale answer is refused.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js'])run(f);
const E=c.window.NexusEngine,msgs=s=>E.inboxSync(s)||E.migrateInbox(s).items;
const items=s=>{E.inboxSync(s);return E.migrateInbox(s).items.filter(m=>m.id.startsWith('better:'))};
// setup: put a clearly weaker starter in mid and a stronger reserve on the roster
const s=E.initial('paiN Gaming');E.autoLine(s);
const mid=s.lineup.mid,best=E.player(s,mid);
const weak=E.player,pool=E.player;
const others=(s.roster||[]).filter(id=>E.player(s,id)?.role==='mid');
assert.ok(items(s).length===0,'escalação automática: nenhum aviso (os melhores já jogam)');
// find any free mid stronger than the current starter by 3+ and add him to the roster
const D=c.window.NEXUS_DATA,cand=D.players.filter(p=>p.role==='mid'&&!(s.roster||[]).includes(p.id)&&E.rating(p)-best.overall>=3).sort((a,b)=>E.rating(a)-E.rating(b))[0];
assert.ok(cand,'há um meia melhor para o teste');
s.roster.push(cand.id);
const got=items(s);assert.equal(got.length,1,'aviso imediato após contratar o melhor');
const m=got[0];assert.match(m.subject,/é melhor que/);assert.deepEqual(JSON.parse(JSON.stringify(m.choices.map(x=>x.id))),['swap','keep']);
// stale: the lineup changed before the answer -> refused, nothing changes
const stale=JSON.parse(JSON.stringify(s));stale.lineup.mid=others.find(id=>id!==mid)||'x';const r0=E.inboxRespond(stale,m.id,'swap');assert.equal(r0.ok,false);
// swap: the reserve takes the position
const r1=E.inboxRespond(s,m.id,'swap');assert.equal(r1.ok,true);assert.equal(s.lineup.mid,cand.id,'o reserva entrou na escalação');
assert.equal(E.inboxRespond(s,m.id,'swap').ok,false,'não responde duas vezes');
assert.equal(items(s).filter(x=>!x.resolved).length,0,'sem novo aviso depois de trocar');
// keep: answered once, no repeat for the same pair
const k=E.initial('paiN Gaming');E.autoLine(k);k.roster.push(cand.id);const mk=items(k)[0];assert.equal(E.inboxRespond(k,mk.id,'keep').ok,true);assert.equal(k.lineup.mid,mid,'manter não muda nada');
assert.equal(items(k).filter(x=>!x.resolved).length,0,'o aviso não volta para o mesmo par');
console.log('inbox-better-bench: ok');
