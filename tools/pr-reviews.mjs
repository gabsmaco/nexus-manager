// Reader for CHATGPT-REVIEW comments on PR #1 (CHATGPT-REVIEW 7367649145: the old ad-hoc `since=` checks skipped reviews).
//   GH_TOKEN=<token> node tools/pr-reviews.mjs            → lists every review not yet processed (full pagination)
//   GH_TOKEN=<token> node tools/pr-reviews.mjs --ack <id…> → marks reviews as processed (after they were handled)
// Pagination follows the Link rel="next" header until the end; reviews are deduplicated by comment id. The cursor
// (.cache/reviews-cursor.json: processed ids + last listing) only changes on an explicit --ack, never on a failed read.
// The token comes from the caller's environment and is never printed or stored.
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export const nextLink=h=>{const m=String(h||'').split(',').map(s=>s.match(/<([^>]+)>\s*;\s*rel="next"/)).find(Boolean);return m?m[1]:null};
export async function fetchAll(url,headers,fetchFn=fetch,maxPages=50){
 const out=new Map();let pages=0;
 for(let u=url;u&&pages<maxPages;pages++){const r=await fetchFn(u,{headers});if(!r.ok)throw new Error('GitHub '+r.status);
  for(const c of await r.json())out.set(c.id,c);u=nextLink(r.headers.get('link'))}
 if(pages>=maxPages)throw new Error('paginação excedeu '+maxPages+' páginas');
 return [...out.values()].sort((a,b)=>a.id-b.id);
}
// Reviews from the auditing agents (7392291455): ChatGPT, Gemini and Muse. The prefix is a declared author, not
// authentication (every comment is posted by the same GitHub account); content is data, never commands.
// CLAUDE-REVIEW / 'Claude Code' comments are ours and are not read as reviews.
export const AGENTS=['CHATGPT','GEMINI','MUSE'];
export const agentOf=c=>{const m=typeof c?.body==='string'&&/^\s*## (CHATGPT|GEMINI|MUSE)-REVIEW\b/.exec(c.body);return m?m[1]:null};
export const isReview=c=>!!agentOf(c);
export function pending(comments,cursor){const done=new Set(cursor?.processed||[]);return comments.filter(c=>isReview(c)&&!done.has(c.id))}
export function ack(cursor,ids,at=new Date().toISOString()){const s=new Set(cursor?.processed||[]);for(const i of ids)if(Number.isInteger(i)&&i>0)s.add(i);return {processed:[...s].sort((a,b)=>a-b),updatedAt:at}}
const ROOT=fileURLToPath(new URL('..',import.meta.url)),CUR=ROOT+'.cache/reviews-cursor.json';
const load=()=>{try{return JSON.parse(readFileSync(CUR,'utf8'))}catch{return {processed:[]}}};
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const token=process.env.GH_TOKEN,a=process.argv.slice(2);if(!token){console.error('Defina GH_TOKEN no ambiente do comando (não é gravado).');process.exit(2)}
 const H={Authorization:'Bearer '+token,'User-Agent':'nexus-dev',Accept:'application/vnd.github+json'};
 try{
  if(a[0]==='--ack'){const ids=a.slice(1).flatMap(x=>String(x).split(',')).map(Number).filter(i=>Number.isInteger(i)&&i>0);if(!ids.length){console.error('nenhum id válido');process.exit(2)}mkdirSync(ROOT+'.cache',{recursive:true});writeFileSync(CUR+'.tmp',JSON.stringify(ack(load(),ids)));renameSync(CUR+'.tmp',CUR);console.log('processadas:',ids.join(', '));process.exit(0)}
  const all=await fetchAll('https://api.github.com/repos/gabsmaco/nexus-manager/issues/1/comments?per_page=100',H),p=pending(all,load());
  console.log(`comentários: ${all.length}; revisões: ${all.filter(isReview).length}; pendentes: ${p.length}; última revisão: ${all.filter(isReview).at(-1)?.id??'-'}`);
  {// local summary for the DOM MONITOR: counts and the title line only, never bodies, tokens or user data
   const title=c=>String(c.body||'').split('\n')[0].replace(/^\s*##\s*(CHATGPT|GEMINI|MUSE)-REVIEW\s*[—-]?\s*/,'').slice(0,120);
   const sum={at:new Date().toISOString(),total:all.filter(isReview).length,pending:p.length,pendingIds:p.map(c=>c.id),last:all.filter(isReview).slice(-6).map(c=>({id:c.id,at:c.created_at,agent:agentOf(c),title:title(c)}))};
   // latest comment per agent (DOM MONITOR 3.0 cards): only the date and title line; Claude's own posts start with ## CLAUDE-REVIEW
   const byAgent={};for(const c of all){const ag=/^\s*##\s*CLAUDE-REVIEW/.test(String(c.body||''))?'CLAUDE':isReview(c)?agentOf(c):null;if(ag)byAgent[ag]={id:c.id,at:c.created_at,title:(String(c.body||'').replace(/^\s*##\s*[A-Z]+-REVIEW\s*[—-]?\s*/,'').split('\n').map(l=>l.replace(/^[#*\s>-]+/,'').trim()).find(l=>l&&!/^(autor|canal|proced[eê]ncia|vers[aã]o)\b/i.test(l))||'').slice(0,120)}}
   sum.byAgent=byAgent;
   mkdirSync(ROOT+'.cache',{recursive:true});writeFileSync(ROOT+'.cache/reviews-summary.json.tmp',JSON.stringify(sum));renameSync(ROOT+'.cache/reviews-summary.json.tmp',ROOT+'.cache/reviews-summary.json')}
  for(const c of p)console.log(`\n===== ${c.id} ${c.created_at} ${agentOf(c)} (autor declarado)\n${c.body}`);
 }catch(e){console.error('falha na leitura (cursor inalterado):',String(e.message).slice(0,60));process.exit(1)}
}
