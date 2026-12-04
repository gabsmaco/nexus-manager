// Wikidata/Commons media (tools/wikidata-media.mjs): identity by exact name + esports description; licence allowlist.
import assert from 'node:assert/strict';
import {pick,licenceOf,LICENCE_OK,TEAM_DESC,PERSON_DESC} from '../tools/wikidata-media.mjs';
const R=[{id:'Q1',label:'LOUD',description:'Brazilian esports organization'},{id:'Q2',label:'Loud',description:'band from Japan'},{id:'Q3',label:'LOUD (album)',description:'album'}];
assert.deepEqual(pick(R,'LOUD',TEAM_DESC),{id:'Q1',desc:'Brazilian esports organization'},'exact name + esports description');
assert.equal(pick([{id:'Q9',label:'Tockers',description:'Brazilian band'}],'Tockers',PERSON_DESC).skip,'item sem descrição de esports','never guessed');
assert.equal(pick([{id:'A',label:'Kami',description:'esports coach'},{id:'B',label:'Kami',description:'League of Legends player'}],'Kami',PERSON_DESC).skip,'mais de um item com esse nome');
assert.equal(pick([{id:'A',label:'Kamikaze',description:'esports'}],'Kami',PERSON_DESC).skip,'nenhum item com esse nome exato','prefix is not identity');
assert.equal(pick([{id:'A',label:'Some Org',aliases:['paiN'],description:'esports club'}],'pain',TEAM_DESC).id,'A','alias counts as the exact name');
for(const ok of ['Public domain','CC0','CC BY 4.0','CC BY-SA 3.0','CC-BY-SA-4.0','PD-textlogo'])assert.ok(LICENCE_OK.test(ok),ok);
for(const no of ['Fair use','Non-free','CC BY-NC 4.0','CC BY-ND 4.0','All rights reserved',''])assert.ok(!LICENCE_OK.test(no),no);
const L=licenceOf({LicenseShortName:{value:'Public domain'},Artist:{value:'<a href="x">Someone</a>'},Restrictions:{value:'trademarked'}});
assert.equal(L.ok,true);assert.equal(L.author,'Someone','HTML stripped');assert.equal(L.trademark,true,'trademark flag kept');
assert.equal(licenceOf({LicenseShortName:{value:'CC BY-NC 2.0'}}).ok,false);
console.log('wikidata-media ok');
