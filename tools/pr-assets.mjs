// Downloads the images the agents publish in PR #1 (Gemini/Muse design proposals, prototypes, visual definitions)
// into design/handoff/<MISSION>/{definicao,inspiracao}/ (7397231289), one file per image, never overwriting: a new
// comment is a new version. Category: INSPIRACAO when the image alt text says so, otherwise DEFINICAO. The mission id
// comes from the comment (DOM-REDESIGN-NN, DOM-MARKETING-NN), default DOM-REDESIGN-01. inspiracao/ files stay local
// (gitignored: third-party references may not be redistributable); manifests and definitions are versioned.
// Only GitHub-hosted attachments are fetched (allowlist below); content must be an image under the size cap.
// Every file gets an entry in the mission manifest.json: file, agent, comment, date, source URL, category, version,
// dimensions (PNG), SHA-256 and state 'proposto' (approval is recorded separately, never inferred).
// Usage: GH_TOKEN=... node tools/pr-assets.mjs [--dry]
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fetchAll,agentOf} from './pr-reviews.mjs';

export const HOSTS=['github.com','user-images.githubusercontent.com','private-user-images.githubusercontent.com'];
export const MAX_BYTES=15*1024*1024;
const EXT={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'};

export const missionOf=body=>(String(body||'').match(/\bDOM-(?:REDESIGN|MARKETING)-\d{2}\b/)||['DOM-REDESIGN-01'])[0];
// images in a comment body: markdown images and <img>, GitHub hosts only (github.com only for /user-attachments/)
export function images(body){
 const out=[],seen=new Set(),add=(u,alt='')=>{try{const x=new URL(u);if(x.protocol!=='https:')return;
  if(!HOSTS.includes(x.hostname))return;if(x.hostname==='github.com'&&!x.pathname.startsWith('/user-attachments/'))return;
  if(!seen.has(x.href)){seen.add(x.href);out.push({url:x.href,category:/inspira/i.test(alt)?'inspiracao':'definicao',alt:alt.slice(0,80)})}}catch{}};
 const s=String(body||'');
 for(const m of s.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g))add(m[2],m[1]);
 for(const m of s.matchAll(/<img\b([^>]*)>/gi)){const src=/\bsrc\s*=\s*["']([^"']+)["']/i.exec(m[1]),alt=/\balt\s*=\s*["']([^"']*)["']/i.exec(m[1]);if(src)add(src[1],alt?alt[1]:'')}
 return out;
}
export const imageUrls=body=>images(body).map(x=>x.url);
export const fileName=(comment,i,ext)=>`${comment.id}-${String(i+1).padStart(2,'0')}.${ext}`;
export function plan(comments,manifest){
 const have=new Set((manifest.files||[]).map(f=>f.url));const todo=[];
 for(const c of comments){const agent=agentOf(c);if(agent!=='GEMINI'&&agent!=='MUSE')continue;const mission=missionOf(c.body);
  images(c.body).forEach((im,i)=>{if(!have.has(im.url))todo.push({agent,mission,comment:c.id,created_at:c.created_at,url:im.url,category:im.category,alt:im.alt,i})})}
 return todo;
}

async function main(){
 const root=fileURLToPath(new URL('..',import.meta.url));
 const token=process.env.GH_TOKEN;if(!token){console.error('GH_TOKEN ausente');process.exit(2)}
 const headers={authorization:'Bearer '+token,accept:'application/vnd.github+json','user-agent':'nexus-pr-assets'};
 const comments=await fetchAll('https://api.github.com/repos/gabsmaco/nexus-manager/issues/1/comments?per_page=100',headers);
 const mfOf=m=>join(root,'design','handoff',m,'manifest.json'),manifests={};
 const load=m=>manifests[m]||(manifests[m]=existsSync(mfOf(m))?JSON.parse(readFileSync(mfOf(m),'utf8')):{v:1,mission:m,files:[]});
 const known={files:[]};for(const m of ['DOM-REDESIGN-01','DOM-MARKETING-01'])known.files.push(...load(m).files);
 const todo=plan(comments,known);console.log('imagens novas: '+todo.length);
 if(process.argv.includes('--dry')){for(const t of todo)console.log(t.agent,t.mission,t.category,t.comment,t.url);return}
 for(const t of todo){
  // attachment URLs redirect to signed storage: the token goes only to the GitHub host, the redirect is followed without it
  let r=await fetch(t.url,{headers:{authorization:'Bearer '+token,'user-agent':'nexus-pr-assets'},redirect:'manual'});
  if(r.status>=300&&r.status<400&&r.headers.get('location'))r=await fetch(r.headers.get('location'),{headers:{'user-agent':'nexus-pr-assets'}});
  const type=(r.headers.get('content-type')||'').split(';')[0].trim();
  if(!r.ok||!EXT[type]){console.log('ignorada ('+r.status+' '+type+'): comentário '+t.comment);continue}
  const buf=Buffer.from(await r.arrayBuffer());if(buf.length>MAX_BYTES){console.log('ignorada (tamanho): comentário '+t.comment);continue}
  const manifest=load(t.mission),sub=join(root,'design','handoff',t.mission,t.category);mkdirSync(sub,{recursive:true});
  const name=t.agent.toLowerCase()+'-'+fileName({id:t.comment},t.i,EXT[type]),path=join(sub,name);
  if(existsSync(path)){console.log('já existe, preservada: '+name);continue}
  writeFileSync(path,buf);
  const dim=type==='image/png'&&buf.length>24?{width:buf.readUInt32BE(16),height:buf.readUInt32BE(20)}:{};
  manifest.files.push({file:t.category+'/'+name,agent:t.agent,comment:t.comment,created_at:t.created_at,url:t.url,category:t.category.toUpperCase(),alt:t.alt,type,...dim,bytes:buf.length,
   sha256:createHash('sha256').update(buf).digest('hex'),version:1+manifest.files.filter(x=>x.alt&&x.alt===t.alt).length,state:'proposto'});
  console.log('baixada: '+t.mission+'/'+t.category+'/'+name);
 }
 for(const [m,man] of Object.entries(manifests)){if(!man.files.length&&!existsSync(mfOf(m)))continue;mkdirSync(join(root,'design','handoff',m),{recursive:true});writeFileSync(mfOf(m),JSON.stringify(man,null,1)+'\n')}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])main().catch(e=>{console.error(String(e.message||e));process.exit(1)});
