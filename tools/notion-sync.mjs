// Token-free Notion mirror worker (owner, 2026-12-05: "tokens 100% for the game"; decision 7440028996).
// A plain local program, no AI: every 20 s it renders the DOM Monitor page (tools/notion-mirror.mjs) from the local
// panel and, only when the content changed, replaces the page body through the official Notion API.
// - Credential: an internal Notion integration token with access ONLY to the mirror page, read from
//   .cache/notion-token (gitignored, never printed, never logged). Without it the worker runs dry and says so.
// - Few calls: the whole body lives inside ONE container block; a sync = append the new container + delete the old
//   one (2-3 requests), well under Notion's ~3 requests/s.
// - Robust: change hash (clock text alone is not a change), backoff on 429/5xx honouring Retry-After, state kept in
//   .cache/notion-sync.json (last hash, last success, consecutive failures), bounded log, single instance (lock port).
// Usage: node tools/notion-sync.mjs [--once] [--detach]
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
import net from 'node:net';
import {render,bodyHash} from './notion-mirror.mjs';
import {appendCapped} from './dom-panel-keeper.mjs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),C=join(ROOT,'.cache');
export const PAGE=process.env.NOTION_MIRROR_PAGE||'42d5b5b97a2e81398c1bc19afc6a1f64';
const STATE=join(C,'notion-sync.json'),LOG=join(C,'notion-sync.log'),LOCK=47625,EVERY=20e3,API='https://api.notion.com/v1';
const log=m=>appendCapped(LOG,new Date().toISOString()+' '+m);

// --- markdown (the small subset render() emits) -> Notion blocks, at most 2 levels so one request can carry it ---
export function rich(s){const out=[];const re=/\*\*([^*]+)\*\*|`([^`]+)`/g;let i=0,m;const un=t=>t.replace(/\\([*_`~<>\[\]|])/g,'$1');
 const push=(t,a={})=>{t=un(t);for(let k=0;k<t.length;k+=1900)out.push({type:'text',text:{content:t.slice(k,k+1900)},annotations:a})};
 while((m=re.exec(s))){if(m.index>i)push(s.slice(i,m.index));m[1]?push(m[1],{bold:true}):push(m[2],{code:true});i=re.lastIndex}
 if(i<s.length)push(s.slice(i));return out.length?out:[{type:'text',text:{content:''}}]}
export function toBlocks(md){const kids=[];let intro=[];
 for(const raw of md.split('\n')){const l=raw.replace(/\s+$/,'');
  if(/^<\/?callout/.test(l))continue;
  if(!kids.length&&!/^## /.test(l)&&l&&!intro.length){intro=rich(l);continue}
  if(!l)continue;
  if(l==='---')kids.push({type:'divider',divider:{}});
  else if(/^## /.test(l))kids.push({type:'heading_2',heading_2:{rich_text:rich(l.slice(3))}});
  else if(/^\t+- /.test(l))kids.push({type:'bulleted_list_item',bulleted_list_item:{rich_text:rich('· '+l.replace(/^\t+- /,''))}});
  else if(/^- /.test(l))kids.push({type:'bulleted_list_item',bulleted_list_item:{rich_text:rich(l.slice(2))}});
  else kids.push({type:'paragraph',paragraph:{rich_text:rich(l)}})}
 return [{type:'callout',callout:{icon:{type:'emoji',emoji:'🟢'},color:'default',rich_text:intro.length?intro:rich('Espelho do DOM Monitor'),children:kids.slice(0,99)}}]}

// --- Notion API with backoff; fetchImpl injectable for tests ---
export async function call(fetchImpl,token,method,path,body,{tries=4,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 for(let a=0;;a++){const r=await fetchImpl(API+path,{method,headers:{authorization:'Bearer '+token,'notion-version':'2022-06-28','content-type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(r.ok)return r.status===204?{}:r.json();
  if((r.status===429||r.status>=500)&&a<tries-1){const ra=Number(r.headers.get('retry-after'));await sleep((Number.isFinite(ra)&&ra>0?ra:2**a)*1000);continue}
  const e=new Error('Notion HTTP '+r.status);e.status=r.status;throw e}}
// replace the page body: append the new container, then delete every older top-level block (the old container)
export async function replaceBody(fetchImpl,token,page,blocks){
 const before=await call(fetchImpl,token,'GET',`/blocks/${page}/children?page_size=100`);
 await call(fetchImpl,token,'PATCH',`/blocks/${page}/children`,{children:blocks});
 for(const b of before.results||[])await call(fetchImpl,token,'DELETE',`/blocks/${b.id}`);
 return (before.results||[]).length}

const readState=()=>{try{return JSON.parse(readFileSync(STATE,'utf8'))}catch{return {}}};
const token=()=>{try{const t=readFileSync(join(C,'notion-token'),'utf8').trim();return /^(ntn_|secret_)[\w-]{20,}$/.test(t)?t:null}catch{return null}};
async function panelState(){const r=await fetch('http://127.0.0.1:47620/api/state').catch(()=>null);if(!r||!r.ok)return null;const st=await r.json();
 try{st.recentCommits=execFileSync('git',['log','--format=%h%x09%s','-8'],{cwd:ROOT,encoding:'utf8'}).trim().split(/\r?\n/).map(l=>{const [sha,...m]=l.split(/\t/);return {sha,subject:m.join(' ')}})}catch{}
 st.versions=versions();return st}
// which build is where (ChatGPT P1 painel): production (origin/main), installed private demo, development HEAD
export function versions(){const git=a=>{try{return execFileSync('git',a,{cwd:ROOT,encoding:'utf8'}).trim()}catch{return null}};
 const home=process.env.NEXUS_DEMO_HOME||join(process.env.LOCALAPPDATA||join(process.env.HOME||'.','.local','share'),'DOM-Demo');
 let demo=null;try{demo=JSON.parse(readFileSync(join(home,'current.json'),'utf8'))}catch{}
 return {producao:git(['rev-parse','--short','origin/main']),demo:demo?{sha:demo.sha,date:demo.date,ci:demo.ci}:null,head:git(['rev-parse','--short','HEAD'])}}
export async function syncOnce({fetchImpl=fetch,tk=token(),state=readState(),get=panelState,save=s=>writeFileSync(STATE,JSON.stringify(s,null,1))}={}){
 const st=await get();if(!st){save({...state,lastError:'painel local indisponível',lastTry:new Date().toISOString()});return 'sem-painel'}
 const body=render(st),h=bodyHash(body);
 if(h===state.hash&&Date.now()-Date.parse(state.lastOk||0)<10*60e3)return 'sem-mudança';// re-write at least every 10 min so the read time stays honest
 if(!tk){save({...state,dry:true,lastTry:new Date().toISOString()});return 'seco'}
 try{await replaceBody(fetchImpl,tk,PAGE,toBlocks(body));save({hash:h,lastOk:new Date().toISOString(),failures:0});return 'escrito'}
 catch(e){const f=(state.failures||0)+1;save({...state,failures:f,lastError:'Notion HTTP '+(e.status||'?'),lastTry:new Date().toISOString()});throw e}}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 mkdirSync(C,{recursive:true});
 if(process.argv.includes('--detach')){const c=spawn(process.execPath,[fileURLToPath(import.meta.url)],{cwd:ROOT,detached:true,stdio:'ignore',windowsHide:true});c.unref();console.log('espelho do Notion em segundo plano (pid '+c.pid+')');process.exit(0)}
 if(process.argv.includes('--once')){const r=await syncOnce().catch(e=>'falha: '+e.message);console.log('espelho do Notion: '+r+(token()?'':' (sem credencial em .cache/notion-token: modo seco)'));process.exit(/falha/.test(r)?1:0)}
 const lock=net.createServer();lock.once('error',()=>{console.log('espelho do Notion já está rodando');process.exit(0)});
 lock.listen(LOCK,'127.0.0.1',()=>{log('espelho iniciado (pid '+process.pid+')'+(token()?'':' em modo seco: falta .cache/notion-token'));let wait=EVERY,last='';
  const loop=async()=>{let r;try{r=await syncOnce();wait=EVERY}catch(e){r='falha: '+e.message;wait=Math.min(wait*2,10*60e3)}
   if(r!==last&&r!=='sem-mudança'||/falha/.test(r))log(r);last=r;setTimeout(loop,wait)};loop()});
}
