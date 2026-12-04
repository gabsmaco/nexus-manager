// Second crest source for the private build (CHATGPT-REVIEW 7419093367): github.com/lootmarket/esport-team-logos.
// The repository declares NO licence and its logos are the teams' trademarks: this is discovery and private use only,
// like the Leaguepedia files (rights stay "pendente" in the IP inventory; logos/ is outside Git; production never
// carries it). Nothing here contacts anyone, creates accounts or bypasses a refusal.
//   node tools/media-lootmarket.mjs plan     -> exact and approximate matches against our crest targets (no download)
//   node tools/media-lootmarket.mjs fetch    -> downloads EXACT matches only, pinned to one commit, 1 file every 2 s;
//                                               approximate matches are listed for review, never downloaded
// Then: NEXUS_BROWSER=<edge> node tools/lp-media-apply.mjs converts them to logos/*.webp like any other source.
import {writeFileSync,existsSync,mkdirSync,readFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {load,targets,readProv,slug} from './lp-media.mjs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),RAW=join(ROOT,'.cache','lp-media','raw');
const PROV=join(ROOT,'docs','business','media-provenance.json'),REPO='lootmarket/esport-team-logos',GAME='league-of-legends';
const MAX_BYTES=2*1024*1024,DELAY=2000;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SUFFIX=/-(esports?|e-sports|gaming|team|club|gg)$/;
export const loose=s=>slug(s).replace(SUFFIX,'');
// exact: one of our names slugs to a folder name. approximate: equal after dropping a generic suffix (needs review:
// "X Academy" vs "X", rebrands). Ambiguity (several folders) is never resolved automatically.
export function match(target,dirs){
 const names=[target.name,target.shortName,target.id].filter(Boolean),ex=names.map(slug).find(s=>dirs.has(s));
 if(ex)return {kind:'exact',dir:ex};
 const want=new Set(names.map(loose).filter(s=>s.length>3)),c=[...dirs].filter(d=>want.has(loose(d)));
 return c.length===1?{kind:'approx',dir:c[0]}:c.length>1?{kind:'ambiguous',dirs:c}:{kind:'none'};
}
// real image bytes only (no HTML error pages, no SVG scripts): PNG, JPEG or WebP signatures, bounded size
export function imageKind(buf){
 if(!buf||buf.length<12||buf.length>MAX_BYTES)return null;
 if(buf[0]===0x89&&buf.toString('latin1',1,4)==='PNG')return 'png';
 if(buf[0]===0xff&&buf[1]===0xd8&&buf[2]===0xff)return 'jpg';
 if(buf.toString('latin1',0,4)==='RIFF'&&buf.toString('latin1',8,12)==='WEBP')return 'webp';
 return null;
}
async function gh(url){const h={'User-Agent':'NEXUS-Manager media research','Accept':'application/vnd.github+json'};if(process.env.GH_TOKEN)h.Authorization='Bearer '+process.env.GH_TOKEN;
 const r=await fetch(url,{headers:h});if(!r.ok)throw new Error('GitHub '+r.status);return r.json()}
async function index(){
 const head=await gh(`https://api.github.com/repos/${REPO}/commits/master`),commit=head.sha;
 const root=await gh(`https://api.github.com/repos/${REPO}/git/trees/${commit}`),lol=root.tree.find(x=>x.path===GAME);
 const sub=await gh(`https://api.github.com/repos/${REPO}/git/trees/${lol.sha}?recursive=1`);
 const files={};for(const x of sub.tree)if(x.type==='blob'&&/\.(png|jpe?g|webp)$/i.test(x.path)){const d=x.path.split('/')[0];(files[d]||=[]).push(x.path)}
 return {commit,files,dirs:new Set(Object.keys(files))};
}
// approximate matches are downloaded only when docs/business/media-review.json approves that exact pair (same
// target name AND same folder), with evidence recorded per item
export function approved(rows,review){const it=review?.items||{};return rows.filter(r=>r.m.kind==='approx'&&it[r.t.name]?.verdict==='aprovado'&&it[r.t.name].dir===r.m.dir)}
// prefer "<dir>/<dir>-logo.png", else the only image of the folder; several candidates -> review
export function pickFile(dir,list){const pref=list.find(p=>p===`${dir}/${dir}-logo.png`);return pref||(list.length===1?list[0]:null)}
async function main(cmd){
 const {commit,files,dirs}=await index(),T=targets(load()).filter(t=>t.kind==='crest'),P=readProv();
 const rows=T.map(t=>({t,m:match({name:t.name,id:t.id},dirs)}));
 const by=k=>rows.filter(r=>r.m.kind===k);
 const sum={commit:commit.slice(0,10),alvos:T.length,exatos:by('exact').length,aproximados:by('approx').length,ambiguos:by('ambiguous').length,sem:by('none').length};
 if(cmd==='plan'){console.log(JSON.stringify(sum));console.log('revisar (aproximados):',by('approx').map(r=>r.t.name+' → '+r.m.dir).join('; ').slice(0,1500));return}
 mkdirSync(RAW,{recursive:true});let got=0,skip=0;
 const REVIEW=(()=>{try{return JSON.parse(readFileSync(join(ROOT,'docs','business','media-review.json'),'utf8'))}catch{return null}})();
 for(const {t,m} of [...by('exact'),...approved(rows,REVIEW)]){
  const it=P.items[t.key]||{};if(it.file&&existsSync(join(RAW,it.file))){skip++;continue}
  const file=pickFile(m.dir,files[m.dir]||[]);if(!file){it.lootmarket={review:'várias imagens na pasta'};P.items[t.key]={...it,kind:'crest',name:t.name,dest:t.dest};continue}
  await sleep(DELAY);
  const url=`https://raw.githubusercontent.com/${REPO}/${commit}/${GAME}/${file}`;
  const r=await fetch(url,{headers:{'User-Agent':'NEXUS-Manager media research'}});
  if(r.status===429||r.status===403){console.log('pausa: HTTP '+r.status+' (sem nova tentativa)');break}
  if(!r.ok){it.lootmarket={error:'HTTP '+r.status};P.items[t.key]={...it,kind:'crest',name:t.name,dest:t.dest};continue}
  const buf=Buffer.from(await r.arrayBuffer()),k=imageKind(buf);
  if(!k){it.lootmarket={error:'não é imagem válida'};P.items[t.key]={...it,kind:'crest',name:t.name,dest:t.dest};continue}
  const name='loot-'+slug(t.name)+'.'+k;writeFileSync(join(RAW,name),buf);
  P.items[t.key]={...it,kind:'crest',name:t.name,dest:t.dest,file:name,source:'lootmarket',
   lootmarket:{repo:REPO,commit,path:GAME+'/'+file,sha256:createHash('sha256').update(buf).digest('hex'),licence:'não declarada pelo repositório; marca do clube; uso privado'}};
  got++;
 }
 P.updatedAt=new Date().toISOString();writeFileSync(PROV,JSON.stringify(P,null,1)+'\n');
 console.log(JSON.stringify({...sum,baixados:got,jaExistentes:skip}));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1].replace(/\//g,'\\')||process.argv[1]===fileURLToPath(import.meta.url))
 main(process.argv[2]||'plan').catch(e=>{console.error(String(e.message||e).slice(0,200));process.exit(1)});
