// DOM ANIMATION ENGINE: private local cache of champion models (owner mission P1, 2026-12-04).
// Riot Games' policy prohibits its IP in games and apps without a licence (docs/business/IP-INVENTORY.md): these files
// are for the owner's PRIVATE demo only. They live in .cache/models (ignored by Git), are never copied to dist/ (what
// Vercel publishes) and only the private demo promotion copies them next to its own release as private-models/.
// Source used: github.com/Santoryo/LeagueModelsGLB (GLB with the game's animations; repository code GPL-3.0, models
// © Riot Games). Khada (modelviewer.lol) has no public API and its terms forbid reverse engineering: never automated.
//   node tools/anim-models.mjs fetch     download what the source publishes (skips files already present)
//   node tools/anim-models.mjs list      show the manifest
import {mkdirSync,existsSync,writeFileSync,readFileSync,statSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),DIR=join(ROOT,'.cache','models'),MAN=join(DIR,'manifest.json');
const UA={'user-agent':'nexus-manager-tools'},API='https://api.github.com/repos/Santoryo/LeagueModelsGLB/contents/champions';
const RAW='https://raw.githubusercontent.com/Santoryo/LeagueModelsGLB/main/champions/';
// GLB header check (magic 'glTF', version 2) before a file is accepted into the cache
export function isGlb(buf){return buf.length>=20&&buf.readUInt32LE(0)===0x46546c67&&buf.readUInt32LE(4)===2&&buf.readUInt32LE(8)===buf.length}
export function glbAnimations(buf){if(!isGlb(buf))return null;const n=buf.readUInt32LE(12);try{return (JSON.parse(buf.subarray(20,20+n).toString('utf8')).animations||[]).map(a=>a.name)}catch{return null}}
const nice=k=>k.charAt(0).toUpperCase()+k.slice(1);
async function fetchAll(){mkdirSync(join(DIR,'lmglb'),{recursive:true});
 const r=await fetch(API,{headers:UA});if(!r.ok)throw new Error('lista HTTP '+r.status);const dirs=(await r.json()).filter(x=>x.type==='dir').map(x=>x.name);
 const man=existsSync(MAN)?JSON.parse(readFileSync(MAN,'utf8')):{schema:1,models:{}};
 man.note='Modelos da Riot Games para a demo PRIVADA do titular (não publicar). Fonte: LeagueModelsGLB; ver tools/anim-models.mjs.';
 for(const c of dirs){const file='lmglb/'+c+'-base.glb',p=join(DIR,file);
  if(!existsSync(p)){const g=await fetch(RAW+c+'/base.glb',{headers:UA});if(!g.ok){console.log(c+': HTTP '+g.status);continue}
   const b=Buffer.from(await g.arrayBuffer());if(!isGlb(b)){console.log(c+': não é um GLB válido; ignorado');continue}writeFileSync(p,b)}
  const b=readFileSync(p),anims=glbAnimations(b)||[];
  man.models[c]={file,name:nice(c),bytes:statSync(p).size,animations:anims.length,source:'LeagueModelsGLB (código GPL-3.0; modelo © Riot Games)',use:'privado'};
  console.log(`${c}: ${Math.round(statSync(p).size/1024)} KB, ${anims.length} animações`)}
 writeFileSync(MAN,JSON.stringify(man,null,1));console.log('manifesto: '+Object.keys(man.models).length+' modelo(s) em '+MAN)}
if(process.argv[1]===fileURLToPath(import.meta.url)){const a=process.argv[2];
 if(a==='fetch')await fetchAll();
 else if(a==='list')console.log(existsSync(MAN)?readFileSync(MAN,'utf8'):'sem manifesto');
 else console.log('uso: node tools/anim-models.mjs fetch | list')}
