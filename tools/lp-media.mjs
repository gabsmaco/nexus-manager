// Team crests and staff photos from the Leaguepedia API (owner's authorisation, 2026-12-04: "tudo isso você consegue via
// api que a comunidade disponibiliza"). Private use only: the files go to logos/ and photos/ (both outside Git); the
// rights stay "pendente" in the IP inventory and nothing is published (production builds never carry these folders).
//   node tools/lp-media.mjs fetch     -> resolves and downloads into .cache/lp-media/raw (resumable)
//   node tools/lp-media.mjs status    -> what is resolved / downloaded / missing
// Rate limit (CLAUDE.md): 12 s between API requests; downloads in batches of 5 with 12 s between batches; no retry: a
// slow-down answer (429/503/402, ratelimited, maxlag) stops the run and keeps what is already recorded.
// Provenance per file (page, file page, licence and author as Leaguepedia reports them) in docs/business/media-provenance.json.
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import vm from 'node:vm';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {quoted} from './roster-sync-lib.mjs';
import {progress,event} from './dev-status.mjs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),RAW=join(ROOT,'.cache','lp-media','raw'),PROV=join(ROOT,'docs','business','media-provenance.json');
const API='https://lol.fandom.com/api.php',DELAY=12000,BATCH=50,DL_BATCH=5;
const UA='NEXUS-Manager/0.4.2 (https://github.com/gabsmaco/nexus-manager; private crest and staff photo research)';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export const slug=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const pageOf=url=>{try{return decodeURIComponent(new URL(url).pathname.replace(/^\/wiki\//,'')).replace(/_/g,' ')}catch{return null}};
const strip=h=>String(h||'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim()||null;
class Pause extends Error{}
async function api(params){
 await sleep(DELAY);
 const res=await fetch(API+'?'+new URLSearchParams({format:'json',maxlag:'5',...params}),{headers:{'User-Agent':UA}});
 if([402,429,503].includes(res.status))throw new Pause('Leaguepedia pediu pausa (HTTP '+res.status+'); o que já foi gravado fica. Não repetir automaticamente.');
 const data=await res.json();
 if(['ratelimited','maxlag'].includes(data?.error?.code))throw new Pause('Leaguepedia pediu pausa ('+data.error.code+').');
 if(data.error)throw new Error('API: '+JSON.stringify(data.error));
 return data;
}
const cargo=async(tables,fields,where)=>(await api({action:'cargoquery',tables,fields,where,limit:'500'})).cargoquery?.map(r=>r.title)||[];
export function load(){
 const c=vm.createContext({window:{}});for(const f of ['real-base.js','staff-data.js','staff-photos.js'])vm.runInContext(readFileSync(join(ROOT,f),'utf8'),c);
 return {teams:c.window.NEXUS_REAL.teams,staff:Object.values(c.window.NEXUS_STAFF_DATA.people||{}),staffPhotos:c.window.NEXUS_STAFF_PHOTOS||{}};
}
export const readProv=()=>existsSync(PROV)?JSON.parse(readFileSync(PROV,'utf8')):{schema:1,note:'Origem das imagens privadas (escudos e fotos da comissão) obtidas pela API da Leaguepedia por autorização do titular em 2026-12-04. Uso privado; direitos de imagem pendentes; nada publicado.',items:{}};
const saveProv=p=>{mkdirSync(dirname(PROV),{recursive:true});p.updatedAt=new Date().toISOString();writeFileSync(PROV+'.tmp',JSON.stringify(p,null,1)+'\n');renameSync(PROV+'.tmp',PROV)};
// targets: every team with a localLogoPath; every staff member without a portrait, by their Leaguepedia page
export function targets({teams,staff,staffPhotos}){
 const out=[];
 for(const t of teams)if(t.localLogoPath&&/^logos\/[-a-z0-9_.]+\.webp$/.test(t.localLogoPath))out.push({key:'team:'+t.id,kind:'crest',name:t.id,dest:t.localLogoPath});
 for(const s of staff){if(staffPhotos[s.id])continue;const page=pageOf(s.source?.url);if(!page)continue;out.push({key:'staff:'+s.id,kind:'staff',name:page,id:s.id,dest:'photos/staff-'+slug(s.nick||page)+'.webp'})}
 return out;
}
const sig=b=>b.length>8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'png':b[0]===255&&b[1]===216&&b[2]===255?'jpg':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':b.toString('ascii',0,6).startsWith('GIF8')?'gif':null;
async function fetchAll(){
 const D=load(),T=targets(D),P=readProv();
 const todo=T.filter(t=>!P.items[t.key]?.file&&!P.items[t.key]?.none);
 console.log('alvos',T.length,'· pendentes',todo.length);
 try{
  // 1. file names: Teams.Image by team name; Players.Image by page (staff have a person page on Leaguepedia)
  const ask=async(kind,table,field,list)=>{for(let i=0;i<list.length;i+=BATCH){const part=list.slice(i,i+BATCH),rows=await cargo(table,`${field},Image`,`${field} IN (${part.map(x=>quoted(x.name)).join(',')})`);
   const by=new Map(rows.map(r=>[String(r[field]).trim(),String(r.Image||'').trim()]));
   for(const x of part){const img=by.get(x.name);P.items[x.key]={...P.items[x.key],kind:x.kind,name:x.name,dest:x.dest,id:x.id,page:'https://lol.fandom.com/wiki/'+encodeURIComponent(x.name.replace(/ /g,'_')),image:img||null,none:img?undefined:'sem imagem na Leaguepedia'}}
   saveProv(P);console.log(kind,'lote',i/BATCH+1,'·',part.filter(x=>P.items[x.key].image).length,'/',part.length,'com imagem')}};
  const need=todo.filter(t=>!P.items[t.key]?.image&&!P.items[t.key]?.none);
  await ask('escudos','Teams','Name',need.filter(t=>t.kind==='crest'));
  await ask('comissão','Players','OverviewPage',need.filter(t=>t.kind==='staff'));
  // 1b. staff without Players.Image: PlayerImages (the person's photo gallery), newest by SortDate; tried once per person
  const gal=Object.entries(P.items).filter(([,v])=>v.kind==='staff'&&!v.image&&!v.galleryTried);
  for(let i=0;i<gal.length;i+=BATCH){const part=gal.slice(i,i+BATCH);
   const rows=await cargo('PlayerImages','Link,FileName,SortDate',`Link IN (${part.map(([,v])=>quoted(v.name)).join(',')})`);
   const best=new Map();for(const r of rows){const l=String(r.Link||'').trim(),f=String(r.FileName||'').trim();if(!l||!f)continue;const o=best.get(l);if(!o||String(r.SortDate||'')>String(o.SortDate||''))best.set(l,r)}
   for(const [,v] of part){v.galleryTried=true;const r=best.get(v.name);if(r){v.image=String(r.FileName).trim();v.imageFrom='PlayerImages';delete v.none}}
   saveProv(P);console.log('comissão (galeria) lote',i/BATCH+1,'·',part.filter(([,v])=>v.image).length,'/',part.length,'com imagem')}
  // 2. file URLs (a 300 px thumbnail) and licence/author metadata
  const unres=Object.entries(P.items).filter(([,v])=>v.image&&!v.url&&!v.file);
  for(let i=0;i<unres.length;i+=BATCH){const part=unres.slice(i,i+BATCH);
   const d=await api({action:'query',prop:'imageinfo',iiprop:'url|extmetadata|mime',iiurlwidth:'300',titles:part.map(([,v])=>'File:'+v.image).join('|')});
   const norm=new Map((d.query?.normalized||[]).map(n=>[n.to,n.from]));const pages=Object.values(d.query?.pages||{});
   for(const pg of pages){const from=norm.get(pg.title)||pg.title,ii=pg.imageinfo?.[0];for(const [,v] of part)if('File:'+v.image===from||'File:'+v.image===pg.title){
    if(!ii){v.none='arquivo inexistente';continue}const m=ii.extmetadata||{};
    v.url=ii.thumburl||ii.url;v.filePage=ii.descriptionurl;v.mime=ii.mime;v.license=strip(m.LicenseShortName?.value);v.author=strip(m.Artist?.value);v.credit=strip(m.Credit?.value)}}
   saveProv(P);console.log('urls lote',i/BATCH+1,'·',part.filter(([,v])=>v.url).length,'/',part.length)}
  // 3. downloads, 5 at a time, 12 s between batches; checked by signature, never executed or unpacked
  mkdirSync(RAW,{recursive:true});
  const dl=Object.entries(P.items).filter(([,v])=>v.url&&!v.file);
  for(let i=0;i<dl.length;i+=DL_BATCH){if(i)await sleep(DELAY);
   await Promise.all(dl.slice(i,i+DL_BATCH).map(async([k,v])=>{const u=new URL(v.url);if(!/(^|\.)nocookie\.net$|(^|\.)fandom\.com$/.test(u.hostname)){v.none='host inesperado';return}
    const res=await fetch(v.url,{headers:{'User-Agent':UA}});if([402,429,503].includes(res.status))throw new Pause('CDN pediu pausa (HTTP '+res.status+').');
    if(res.status===403)throw new Pause('CDN de imagens recusou o acesso (HTTP 403): bloqueio respeitado, sem contorno; decisão do titular.');// 2026-12-04: the Fandom image CDN refused every downloadif(!res.ok){v.none='HTTP '+res.status;return}
    const b=Buffer.from(await res.arrayBuffer());const t=sig(b);if(!t||b.length>3e6){v.none='arquivo não é imagem válida';return}
    const f=slug(k)+'.'+t;writeFileSync(join(RAW,f),b);v.file=f;v.bytes=b.length;v.collected=new Date().toISOString().slice(0,10)}));
   saveProv(P);progress('leaguepedia',{phase:'downloads',done:Math.min(i+DL_BATCH,dl.length),total:dl.length,detail:'5 por lote, 12 s entre lotes'});console.log('downloads',Math.min(i+DL_BATCH,dl.length),'/',dl.length)}
 }catch(e){saveProv(P);if(e instanceof Pause){console.error(e.message);event('erro','Leaguepedia: '+e.message);progress('leaguepedia',{phase:'parado',detail:e.message});process.exit(2)}throw e}
 status();
}
export function status(){const P=readProv(),v=Object.values(P.items),c=k=>v.filter(x=>x.kind===k);
 for(const k of ['crest','staff']){const a=c(k);console.log(k==='crest'?'escudos':'comissão',': registrados',a.length,'· baixados',a.filter(x=>x.file).length,'· sem imagem',a.filter(x=>x.none).length)}}
if(process.argv[1]===fileURLToPath(import.meta.url)){const cmd=process.argv[2];if(cmd==='fetch')await fetchAll();else if(cmd==='status')status();else{const T=targets(load());console.log('uso: node tools/lp-media.mjs fetch|status ·',T.filter(t=>t.kind==='crest').length,'escudos e',T.filter(t=>t.kind==='staff').length,'pessoas da comissão sem foto como alvos')}}
