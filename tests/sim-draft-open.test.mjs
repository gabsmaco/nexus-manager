// P1-16 (MSG-105): simulating (delegated) while the interactive draft is open is not an "engine error": it stops with its own reason, keeps the cause text and does not play or change anything.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','sim-long.js'])run(f);
const E=c.window.NexusEngine;
const s=E.initial('paiN Gaming');E.autoLine(s);const err=E.phaseStart(s);assert.ok(!err,'o draft alternado abre: '+err);
const info=E.phaseInfo(s);assert.ok(info&&info.step<10,'draft aberto no começo');
const hist=s.history.length,day=s.day,before=JSON.stringify(s.phase);
const out=E.advance(s,{mode:'match'});
assert.equal(out.stopped,'draft','motivo próprio, não "error": '+out.stopped);
assert.equal(out.reason,'Draft alternado em andamento');
assert.match(out.detail,/draft alternado/i,'a causa continua visível');
assert.equal(out.played,0);assert.equal(s.history.length,hist,'nenhuma partida jogada');
assert.equal(JSON.stringify(s.phase),before,'o draft aberto não foi alterado');
// without an open draft nothing changes: a normal match still plays
E.phaseCancel(s);const ok=E.advance(s,{mode:'match'});assert.ok(ok.played===1||ok.stopped,'sem draft aberto segue como antes: '+JSON.stringify([ok.played,ok.stopped]));
console.log('sim-draft-open: ok');
