// Incomplete opponents (queue adversario-incompleto; lineup integrity 7398812487; review 7401455598):
// a club with an empty role signs a REAL active free agent (own region first) instead of fielding "Reserva IA".
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const load=()=>{const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js'])vm.runInContext(readFileSync(f,'utf8'),c);return c.window.NexusEngine};
const R=['top','jungle','mid','adc','sup'];
const scenario=E=>{const s=E.initial('T1'),o=E.next(s);
 // the opponent loses every jungler and support (recorded transfers): elenco 3/5
 for(const p of E.D.players)if(['jungle','sup'].includes(p.role)&&E.clubOf(s,p)===o.id)s.career.ownership[p.id]=null;
 return {s,o}};
{const E=load(),{s,o}=scenario(E);
 const before=new Set(E.D.players.filter(p=>E.clubOf(s,p)===o.id&&R.includes(p.role)).map(p=>p.role)).size;assert.equal(before,3);
 const snap=JSON.stringify(s),ep=E.draftTools.enemyPlayers(s);assert.equal(JSON.stringify(s),snap,'M4: olhar o draft nao grava o save');
 assert.equal(Object.values(ep).filter(p=>String(p.id).startsWith('ai-')).length,0,'nenhum jogador sintético');
 for(const r of R){const p=ep[r];assert.equal(p.role,r);assert.ok(E.clubOf(s,p)===o.id||E.vacancyMoves(s,o.id).some(m=>m.id===p.id),'do clube ou contratacao prevista');assert.ok(E.P[p.id],'jogador real do catálogo');assert.ok(!p.inactiveSince,'ativo')}
 assert.equal(E.marketNews(s).filter(x=>x.kind==='vaga').length,0,'nada contratado so por olhar');
 E.coverVacancies(s,o.id);// the real match (E.simulate) commits
 const moves=E.marketNews(s).filter(x=>x.kind==='vaga');assert.equal(moves.length,2);
 for(const mv of moves){const p=E.P[mv.id];assert.equal(p.region,'Coreia','prefere a região do clube');assert.ok(!s.roster.includes(mv.id),'nunca do elenco do usuário')}
 assert.match(s.log[0],/simulado/);
 // idempotent: a second look (draft, simulate, reload) signs nobody else
 E.draftTools.enemyPlayers(s);E.coverVacancies(s,o.id);assert.equal(E.marketNews(s).filter(x=>x.kind==='vaga').length,2);
 // user's own club is never touched
 assert.equal(E.coverVacancies(s,s.team).length,0);
 // determinism: an independent run makes the same signings
 const E2=load(),b=scenario(E2);E2.coverVacancies(b.s,b.o.id);
 assert.equal(JSON.stringify(E2.marketNews(b.s).filter(x=>x.kind==='vaga').map(x=>x.id)),JSON.stringify(moves.map(x=>x.id)));
 // a save without aiMarket (old save) is migrated, and a corrupted history is tolerated
 const c=scenario(E2);delete c.s.career.aiMarket;E2.coverVacancies(c.s,c.o.id);assert.ok(Array.isArray(c.s.career.aiMarket.history));
 const d=scenario(E2);d.s.career.aiMarket={version:1,history:'x'};assert.equal(E2.coverVacancies(d.s,d.o.id).length,2)}
console.log('vacancy ok');
