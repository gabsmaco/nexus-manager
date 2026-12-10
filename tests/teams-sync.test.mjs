// Team organisation collector transforms (offline fixtures, no network).
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {toTeams,build,validate,toScript,fromScript,yes} from '../tools/sync-teams.mjs';
assert.equal(yes('1'),true);assert.equal(yes('Yes'),true);assert.equal(yes(''),false);assert.equal(yes(null),false);assert.equal(yes('0'),false);
const asked=['paiN Gaming Academy','LOUD','Equipe Sem Página'];
const rows=[{Name:'paiN Gaming Academy',OrganizationPage:'paiN Gaming',IsDisbanded:'',RenamedTo:''},{Name:'LOUD',OrganizationPage:'',IsDisbanded:'0',RenamedTo:''},
 {Name:'LOUD',OrganizationPage:'Outra',IsDisbanded:'1'},{Name:'Não Pedida',OrganizationPage:'X',IsDisbanded:'1'}];
const t=toTeams(asked,rows);
assert.deepEqual(t['paiN Gaming Academy'],{org:'paiN Gaming',disbanded:false,renamedTo:null},'organisation documented');
assert.deepEqual(t.LOUD,{org:null,disbanded:false,renamedTo:null},'first row wins; empty org is null, not guessed');
assert.equal(t['Não Pedida'],undefined,'only asked names');
const d=build(asked,t,'2026-12-03');
assert.deepEqual(d.notFound,['Equipe Sem Página'],'missing teams recorded, never filled');
assert.deepEqual(validate(d),[]);
assert.ok(validate({...d,teams:{X:{org:null,disbanded:'no'}}}).length);
assert.ok(validate({...d,notFound:['LOUD']}).some(e=>/não encontrado/.test(e)));
assert.deepEqual(fromScript(toScript(d)),d);
if(existsSync('team-org-data.js'))assert.deepEqual(validate(fromScript(readFileSync('team-org-data.js','utf8'))),[],'shipped data valid');
console.log('teams-sync ok');
