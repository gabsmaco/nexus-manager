// League logos from the PandaScore audit (owner order 2026-12-09: "use o do Panda"). Local only: files go to logos/ (git-ignored),
// never to the public repository. The image URLs come from .cache/panda/liga-audit.json (tools/panda-audit.mjs), so this makes no
// API request and needs no token: the images are public CDN files. One request per league, with a pause between them.
// PandaScore does not declare an image licence; the owner assumes the risk and removes on request. For that, every file's origin is
// recorded in logos/league-manifest.json (not copied into the build).
//   node tools/panda-league-logos.mjs [--force]
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),LOGOS=join(ROOT,'logos'),AUDIT=join(ROOT,'.cache','panda','liga-audit.json');
const MANIFEST=join(LOGOS,'league-manifest.json'),MAX=2*1024*1024,UA='dom-esports-manager-local-tool';
export const kind=b=>{
 if(b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'png';
 if(b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp';
 if(b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return 'jpg';
 return null;
};
export const slug=k=>String(k).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
async function main(){
 if(!existsSync(AUDIT)){console.log('Sem .cache/panda/liga-audit.json: rode antes node tools/panda-audit.mjs');return 1}
 const j=JSON.parse(readFileSync(AUDIT,'utf8')),force=process.argv.includes('--force');
 mkdirSync(LOGOS,{recursive:true});
 let man={};try{man=JSON.parse(readFileSync(MANIFEST,'utf8'))}catch(e){}
 let ok=0,skip=0,bad=0;
 for(const [k,L] of Object.entries(j.leagues||{})){
  const s=slug(k);
  if(!L.image||!/^https:\/\/cdn-api\.pandascore\.co\//.test(L.image)){console.log(k+': sem imagem na PandaScore');bad++;continue}
  const had=Object.keys(man).find(f=>f.startsWith('league-'+s+'.')&&existsSync(join(LOGOS,f)));
  if(had&&!force){console.log(k+': já existe ('+had+')');skip++;continue}
  try{
   const r=await fetch(L.image,{headers:{'user-agent':UA}});
   if(!r.ok){console.log(k+': HTTP '+r.status);bad++;continue}
   const b=Buffer.from(await r.arrayBuffer()),t=kind(b);
   if(!t||b.length>MAX){console.log(k+': formato não suportado ou grande demais ('+(t||'?')+', '+b.length+' bytes)');bad++;continue}
   const name='league-'+s+'.'+t;writeFileSync(join(LOGOS,name),b);
   man[name]={league:k,source:L.image,tournament:L.tournament||'',savedAt:new Date().toISOString(),bytes:b.length};
   console.log(k+': '+name+' ('+b.length+' bytes)');ok++;
  }catch(e){console.log(k+': falhou ('+(e.code||e.name)+')');bad++}
  await new Promise(r=>setTimeout(r,1200));
 }
 writeFileSync(MANIFEST,JSON.stringify(man,null,1));
 console.log('baixadas '+ok+', já existiam '+skip+', com problema '+bad);return bad?1:0;
}
if(import.meta.url===new URL('file:///'+process.argv[1].replace(/\\/g,'/')).href)process.exitCode=await main();
