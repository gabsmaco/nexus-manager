// A team without a crest path in the source uses logos/<name>.webp only when the build has that file.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const teams=[{id:'a',name:'INTZ',localLogoPath:null},{id:'b',name:'LØS Grandão',localLogoPath:null},{id:'c',name:'Sem Arquivo',localLogoPath:null},
 {id:'d',name:'Dono',localLogoPath:'logos/dono.webp'},{id:'e',name:'DONO',localLogoPath:null}];
const window={NEXUS_DATA:{mode:'real',players:[],teams},NEXUS_HOSTED_MEDIA:['logos/intz.webp','logos/los-grandao.webp','logos/dono.webp']};
vm.runInContext(readFileSync('media-apply.js','utf8'),vm.createContext({window}));
assert.deepEqual(teams.map(t=>t.logo||null),['logos/intz.webp','logos/los-grandao.webp',null,'logos/dono.webp',null]);
console.log('escudo pelo nome ok: só com arquivo no build e sem tomar o de outro time');
