// DOM MONITOR: what is happening on GitHub, read by the panel itself (owner request 2026-12-04 ~22:20: show
// "TESTANDO NO GITHUB" while the CI runs, and the newest audits of each AI instead of a stale cache).
// The repository is public: plain unauthenticated GETs (no token, generic User-Agent, nothing personal sent), with
// ETag so unchanged answers (304) do not count against GitHub's 60 requests/hour; CI every 3 min, comments every 10 min (at most ~38 requests/hour even with no 304).
// Pure parsers are exported for the tests; the poller never throws and keeps the last good reading with its age.
const REPO='gabsmaco/nexus-manager',BRANCH='v0.4.2-match-engine',API='https://api.github.com/repos/'+REPO;
const UA={'user-agent':'nexus-manager-dom-monitor','accept':'application/vnd.github+json'};

// newest workflow run of the branch -> what the owner sees
export function ciView(runs,now=Date.now()){
 const r=(runs?.workflow_runs||[])[0];if(!r)return null;
 const running=r.status==='in_progress'||r.status==='queued'||r.status==='waiting'||r.status==='pending';
 const ok=r.conclusion==='success';
 return {sha:String(r.head_sha||'').slice(0,7),status:r.status,conclusion:r.conclusion||null,running,
  label:running?'TESTANDO NO GITHUB':ok?'CI VERDE':r.conclusion?'CI FALHOU ('+r.conclusion+')':'CI '+r.status,
  startedAt:r.run_started_at||r.created_at||null,updatedAt:r.updated_at||null,url:r.html_url||null,
  minutes:r.run_started_at?Math.max(0,Math.round((now-Date.parse(r.run_started_at))/60000)):null};
}
// newest comment of each agent prefix on PR #1 (declared author, not authentication)
const PREFIX={CHATGPT:/^##\s*CHATGPT-REVIEW/i,GEMINI:/^##\s*GEMINI-REVIEW/i,MUSE:/^##\s*MUSE-REVIEW/i,CLAUDE:/^##\s*CLAUDE-REVIEW/i};
export function latestByAgent(comments){
 const out={};for(const c of comments||[]){const body=String(c?.body||'').trimStart();
  for(const [k,re] of Object.entries(PREFIX))if(re.test(body)){const at=c.created_at||null;
   if(!out[k]||Date.parse(at)>Date.parse(out[k].at)){const first=body.split(/\r?\n/)[0].replace(PREFIX[k],'').replace(/^[\s—–:-]+/,'').slice(0,160);
    out[k]={id:c.id,at,title:first||'(sem título)',url:c.html_url||null}}}}
 return out;
}
// last page number from a Link header (comments are listed oldest first)
export function lastPage(link){const m=String(link||'').match(/[?&]page=(\d+)>;\s*rel="last"/);return m?Number(m[1]):1}

const cache={ci:null,ciAt:0,agents:null,agentsAt:0,error:null,errorAt:0,etag:{}};
async function get(url){
 const h={...UA};if(cache.etag[url])h['if-none-match']=cache.etag[url].tag;
 const r=await fetch(url,{headers:h,signal:AbortSignal.timeout(8000)});
 if(r.status===304)return {json:cache.etag[url].json,link:cache.etag[url].link};
 if(r.status===403||r.status===429)throw new Error('limite do GitHub atingido (sem token, por escolha); nova leitura depois');
 if(!r.ok)throw new Error('GitHub respondeu HTTP '+r.status);
 const json=await r.json(),link=r.headers.get('link');const tag=r.headers.get('etag');if(tag)cache.etag[url]={tag,json,link};return {json,link};
}
export async function pollCi(){try{const {json}=await get(`${API}/actions/runs?branch=${BRANCH}&per_page=1`);cache.ci=ciView(json);cache.ciAt=Date.now();cache.error=null}catch(e){cache.error=String(e.message||e).slice(0,120);cache.errorAt=Date.now()}}
export async function pollAgents(){try{const first=await get(`${API}/issues/1/comments?per_page=100`);let items=first.json;const n=lastPage(first.link);
  if(n>1){const last=await get(`${API}/issues/1/comments?per_page=100&page=${n}`);items=last.json;
   // the newest page may hold only a few comments: read the one before it too, so no agent's latest is missed
   if(n>2){const prev=await get(`${API}/issues/1/comments?per_page=100&page=${n-1}`);items=[...prev.json,...items]}}
  cache.agents=latestByAgent(items);cache.agentsAt=Date.now();cache.error=null}catch(e){cache.error=String(e.message||e).slice(0,120);cache.errorAt=Date.now()}}
export function startRemote(){pollCi();pollAgents();setInterval(pollCi,180e3).unref();setInterval(pollAgents,600e3).unref()}
export const remote=()=>({ci:cache.ci,ciAt:cache.ciAt||null,agents:cache.agents,agentsAt:cache.agentsAt||null,error:cache.error,errorAt:cache.errorAt||null});
