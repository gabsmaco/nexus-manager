// DOM MONITOR: what is happening on GitHub, read by the panel itself (owner request 2026-12-04 ~22:20: show
// "TESTANDO NO GITHUB" while the CI runs, and the newest audits of each AI instead of a stale cache).
// The repository is public: plain unauthenticated GETs (no token, generic User-Agent, nothing personal sent), with
// ETag so unchanged answers (304) do not count against GitHub's 60 requests/hour; CI every 3 min, comments every
// 10 min (at most ~38 requests/hour even with no 304).
// 3.6 (CHATGPT-REVIEW 7429540827): agent headers found after a short known preamble (Muse's ACK 7429094254), never in
// quotes or code; the last signal per agent persists across restarts (only the newest pages are read, so older
// signals are kept, never lost); CI picked by the local commit (a run of another commit is labelled as such); CI and
// comment errors kept apart; a 403 may be permission or quota. Declared author, not authentication.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const REPO='gabsmaco/nexus-manager',BRANCH='v0.4.2-match-engine',API='https://api.github.com/repos/'+REPO;
const UA={'user-agent':'nexus-manager-dom-monitor','accept':'application/vnd.github+json'};
const CACHE=join(dirname(fileURLToPath(import.meta.url)),'..','.cache','remote-agents.json');

const running=r=>['in_progress','queued','waiting','pending','requested'].includes(r?.status);
// the run of the local commit when there is one; otherwise the newest, labelled as another commit
export function ciView(runs,now=Date.now(),head=null){
 const all=runs?.workflow_runs||[];if(!all.length)return null;
 const mine=head?all.find(r=>String(r.head_sha||'').startsWith(head)||head.startsWith(String(r.head_sha||'').slice(0,7))):null;
 const r=mine||all[0],ok=r.conclusion==='success',run=running(r);
 return {sha:String(r.head_sha||'').slice(0,7),status:r.status,conclusion:r.conclusion||null,running:run,otherCommit:!!head&&!mine,
  label:run?'TESTANDO NO GITHUB':ok?'CI VERDE':r.conclusion?'CI FALHOU ('+r.conclusion+')':'CI '+r.status,
  startedAt:r.run_started_at||r.created_at||null,updatedAt:r.updated_at||null,url:r.html_url||null,
  minutes:r.run_started_at?Math.max(0,Math.round((now-Date.parse(r.run_started_at))/60000)):null};
}
// the agent header of a comment: '## <AGENT>-REVIEW' as a line of its own within the first lines (a short preamble
// such as 'Publicado por ordem do titular…' is allowed), never inside a blockquote or a code fence
const AG=['CHATGPT','GEMINI','MUSE','CLAUDE'],HEAD_RE=/^##\s*(CHATGPT|GEMINI|MUSE|CLAUDE)-REVIEW\b\s*[—–:-]?\s*(.*)$/i;
export function headerOf(body,maxLines=12){let fence=false;const lines=String(body||'').split(/\r?\n/).slice(0,maxLines);
 for(const raw of lines){const l=raw.trim();if(/^(```|~~~)/.test(l)){fence=!fence;continue}if(fence||l.startsWith('>'))continue;
  const m=HEAD_RE.exec(l);if(m)return {agent:m[1].toUpperCase(),title:(m[2]||'').trim().slice(0,160)}}
 return null}
export function latestByAgent(comments,prev={}){
 const out={...prev},seen=new Set();
 for(const c of comments||[]){if(!c||seen.has(c.id))continue;seen.add(c.id);const h=headerOf(c.body);if(!h)continue;
  const cur=out[h.agent],at=c.created_at||null;
  if(!cur||Date.parse(at)>Date.parse(cur.at))out[h.agent]={id:c.id,at,title:h.title||'(sem título)',url:c.html_url||null}}
 return out;
}
// activity log for the indicators: one entry per agent comment seen (id, time, agent), deduplicated, oldest first,
// capped; it only grows from what was really read on the PR, so its start date is the measurement window's floor
export function activityLog(comments,prev=[],cap=3000){
 const byId=new Map((prev||[]).map(e=>[e.id,e]));
 for(const c of comments||[]){if(!c?.id||byId.has(c.id))continue;const h=headerOf(c.body);if(h)byId.set(c.id,{id:c.id,at:c.created_at||null,agent:h.agent})}
 return [...byId.values()].filter(e=>e.at).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)).slice(-cap);
}
// last page number from a Link header (comments are listed oldest first)
export function lastPage(link){const m=String(link||'').match(/[?&]page=(\d+)>;\s*rel="last"/);return m?Number(m[1]):1}
export function errorText(status){return status===403?'GitHub recusou (403: limite de requisições ou permissão)':status===429?'limite de requisições do GitHub (429)':'GitHub respondeu HTTP '+status}

const load=()=>{try{return JSON.parse(readFileSync(CACHE,'utf8'))}catch{return {agents:{},agentsAt:null,log:[]}}};
const persisted=load();
const cache={ci:null,ciAt:0,ciError:null,agents:persisted.agents||{},agentsAt:persisted.agentsAt||null,agentsError:null,etag:{},log:persisted.log||[],ciRuns:[]};
let headOf=()=>null;
async function get(url){
 const h={...UA};if(cache.etag[url])h['if-none-match']=cache.etag[url].tag;
 const r=await fetch(url,{headers:h,signal:AbortSignal.timeout(8000)});
 if(r.status===304)return {json:cache.etag[url].json,link:cache.etag[url].link};
 if(!r.ok)throw new Error(errorText(r.status));
 const json=await r.json(),link=r.headers.get('link');const tag=r.headers.get('etag');if(tag)cache.etag[url]={tag,json,link};return {json,link};
}
export async function pollCi(){try{const {json}=await get(`${API}/actions/runs?branch=${BRANCH}&per_page=10`);cache.ci=ciView(json,Date.now(),headOf());cache.ciRuns=(json?.workflow_runs||[]).map(r=>({sha:String(r.head_sha||'').slice(0,7),conclusion:r.conclusion||null,status:r.status,at:r.run_started_at||r.created_at||null}));cache.ciAt=Date.now();cache.ciError=null}catch(e){cache.ciError=String(e.message||e).slice(0,120)}}
export async function pollAgents(){try{const first=await get(`${API}/issues/1/comments?per_page=100`);let items=first.json;const n=lastPage(first.link);
  if(n>1){const last=await get(`${API}/issues/1/comments?per_page=100&page=${n}`);items=last.json;
   if(n>2){const prev=await get(`${API}/issues/1/comments?per_page=100&page=${n-1}`);items=[...prev.json,...items]}}
  // first run with no activity log: read the older pages once (a bounded backfill, then only the last pages)
  if(!cache.log.length&&n>3){let old=[...first.json];for(let p=2;p<=n-2;p++){try{old=old.concat((await get(API+'/issues/1/comments?per_page=100&page='+p)).json)}catch{break}}cache.log=activityLog(old,cache.log)}
  cache.agents=latestByAgent(items,cache.agents);cache.log=activityLog(items,cache.log);cache.agentsAt=Date.now();cache.agentsError=null;
  try{mkdirSync(dirname(CACHE),{recursive:true});writeFileSync(CACHE,JSON.stringify({agents:cache.agents,agentsAt:cache.agentsAt,log:cache.log}))}catch{}}
 catch(e){cache.agentsError=String(e.message||e).slice(0,120)}}
export function startRemote(getHead){if(typeof getHead==='function')headOf=getHead;pollCi();pollAgents();setInterval(pollCi,180e3).unref();setInterval(pollAgents,600e3).unref()}
export const remote=()=>({ci:cache.ci,ciAt:cache.ciAt||null,agents:cache.agents,agentsAt:cache.agentsAt||null,ciError:cache.ciError,agentsError:cache.agentsError,log:cache.log,ciRuns:cache.ciRuns,error:cache.ciError||cache.agentsError||null});
