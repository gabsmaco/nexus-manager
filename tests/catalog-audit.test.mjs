// Catalogue audit invariants (P1 step 2): zero integrity errors in the shipped catalogue, tier derived from documented
// leagues (the reported Juventus Gaming White is Tier 2 by its players), injected faults detected, read-only.
import assert from 'node:assert/strict';
import {load,audit} from '../tools/audit-catalog.mjs';
const data=load(),before=JSON.stringify(data.R),a=audit(data);
for(const [k,v] of Object.entries(a.errors))assert.deepEqual(v,[],k);
assert.equal(JSON.stringify(data.R),before,'audit never changes data');
const t=id=>a.teams.find(x=>x.id===id);
assert.equal(t('Juventus Gaming White').tier,2,'derived from players, not from the name');
assert.equal(t('Juventus Gaming White').league,'Circuito Desafiante');
assert.equal(t('LOUD').tier,1);
assert.equal(t('Ilha das Lendas').tier,null,'no current players: no tier');
assert.ok(a.warnings.conflicts.every(c=>c.issue&&c.team&&c.year),'conflicts carry team, year and reason');
// injected faults
const R=JSON.parse(before);R.teams.push({...R.teams[0]});R.players.push({...R.players[0],id:'x-orphan',team:'Equipe Inexistente'});R.players.push({...R.players[1]});
const b=audit({R,L:data.L});
assert.equal(b.errors.duplicateTeamIds.length,1);assert.deepEqual(b.errors.missingTeams,['Equipe Inexistente']);assert.equal(b.errors.duplicatePlayerIds.length,1);
// a documented Tier 1 participant whose players are all in a Tier 2 league is reported
const R2=JSON.parse(before);for(const p of R2.players)if(p.team==='LOUD')p.league='Circuito Desafiante';
assert.ok(audit({R:R2,L:data.L}).warnings.conflicts.some(c=>c.team==='LOUD'&&/Circuito Desafiante/.test(c.issue)));
assert.equal(JSON.stringify(audit(data).teams),JSON.stringify(a.teams),'deterministic');
// staff checks: no duplicate ids; similar nicks and employment at teams without roster flagged, never merged
{const {staffAudit}=await import('../tools/audit-catalog.mjs');assert.ok(a.staff&&a.staff.people>0);assert.deepEqual(a.staff.duplicateIds,[]);
 const S={people:[{id:'a',nick:'Ábc',status:'DESCONHECIDO'},{id:'b',nick:'abc',status:'EMPREGADO',team:'Inexistente'},{id:'c',nick:'X',status:'EMPREGADO',team:'Ilha das Lendas'}]};const z=staffAudit(S,data.R);
 assert.deepEqual(z.similarNicks,[['a','b']]);assert.deepEqual(z.employedMissingTeam,['b → Inexistente']);assert.deepEqual(z.employedNoRoster,['c → Ilha das Lendas']);assert.equal(S.people.length,3,'never merged');}
console.log('catalog-audit ok');
