// Career relations: a documented dispute blocks the signing (with the reason and a public source), a soft one raises
// the wage floor, releasing a player makes him resent YOUR club for 180 days, and nothing else changes.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','staff.js','transfer-talks.js','relations-data.js','player-relations.js'])run(f);
const E=ctx.window.NexusEngine,R=ctx.window.NEXUS_RELATIONS;
// data discipline: every entry has a public source and a neutral summary
for(const r of R){assert.match(r.source,/^https:\/\//,r.player+' needs a source');assert.ok(r.summary.length>20&&r.since&&['litigio','saida-conturbada'].includes(r.kind),r.player)}
const clone=o=>JSON.parse(JSON.stringify(o));
const robo=E.D.players.find(p=>p.name==='Robo'),pain=E.D.teams.find(t=>/^paiN Gaming$/i.test(t.name)||t.id==='paiN Gaming');
assert.ok(robo&&pain,'Robo and paiN exist in the base');
const s=E.initial(pain.id);E.autoLine(s);s.money=50e6;
const rel=E.relation(s,robo.id,pain.id);
assert.equal(rel.block,true);assert.match(rel.reason,/não negocia/);assert.match(rel.source,/^https:/);
assert.match(E.negotiate(s,robo.id,1e6,1e5,180),/não negocia/,'direct signing blocked');
assert.match(E.talkStart(s,robo.id).error,/não negocia/,'talks blocked');
// another club is unaffected
const other=E.D.teams.find(t=>t.id!==pain.id&&E.D.players.some(p=>p.team===t.id));const s2=E.initial(other.id);
assert.equal(E.relation(s2,robo.id,other.id),null);
// resentment after releasing: +15% for 180 days, then gone
const s3=clone(s);const mine=s3.roster[0];const rr=E.release(s3,mine);assert.equal(rr,'');
const g=E.relation(s3,mine,s3.team);assert.ok(g&&g.markup===.15&&!g.block);
s3.day+=181;assert.equal(E.relation(s3,mine,s3.team),null);
assert.equal(E.relation(null,robo.id,pain.id),null);assert.equal(E.relation(s,'nobody',pain.id),null);
console.log('relations ok · litígio documentado bloqueia · mágoa pós-dispensa 180 dias · sem fonte não entra');

// Wording: a rule of the game is never presented as something the real person said or feels.
{const src=(await import('node:fs')).readFileSync('player-relations.js','utf8');
 (await import('node:assert/strict')).default.ok(!/guarda mágoa|não aceita/.test(src)&&(src.match(/Regra simulada do jogo/g)||[]).length===2,'simulated rules are labelled');}
