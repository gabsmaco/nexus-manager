// PR review reader: full pagination via Link rel="next", dedup by id, cursor only on explicit ack, failures keep it.
import assert from 'node:assert/strict';
import {nextLink,fetchAll,pending,ack,isReview,agentOf} from '../tools/pr-reviews.mjs';
assert.equal(nextLink('<https://x/c?page=2>; rel="next", <https://x/c?page=2>; rel="last"'),'https://x/c?page=2');
assert.equal(nextLink('<https://x/c?page=1>; rel="prev", <https://x/c?page=1>; rel="first"'),null);assert.equal(nextLink(null),null);
const mk=(id,body)=>({id,body,created_at:'t'});
const p1=Array.from({length:100},(_,i)=>mk(1000+i,i%2?'## CHATGPT-REVIEW — a':'## Claude Code — r')),p2=[mk(1099,'## CHATGPT-REVIEW — dup'),mk(2000,'## CHATGPT-REVIEW — nova'),mk(2001,'texto livre')];
const pages={'u?p=1':{list:p1,link:'<u?p=2>; rel="next"'},'u?p=2':{list:p2,link:'<u?p=1>; rel="prev"'}};
const fake=async u=>({ok:true,json:async()=>pages[u].list,headers:{get:k=>k==='link'?pages[u].link:null}});
const all=await fetchAll('u?p=1',{},fake);assert.equal(all.length,102,'page 2 is read; duplicate id merged');assert.ok(all.some(c=>c.id===2000),'the recent review on page 2 is found');
assert.deepEqual(all.map(c=>c.id),[...all.map(c=>c.id)].sort((a,b)=>a-b));
let cur={processed:[]};assert.equal(pending(all,cur).length,51);
cur=ack(cur,[...all.filter(isReview).map(c=>c.id).filter(i=>i<2000)],'T');assert.deepEqual(pending(all,cur).map(c=>c.id),[2000]);
assert.deepEqual(ack(cur,[2000,'x',-1,2000],'T').processed.slice(-1),[2000],'only valid ids, no duplicates');
await assert.rejects(fetchAll('u?p=1',{},async()=>({ok:false,status:502})),/502/,'a failed read throws, so the cursor is never advanced');
await assert.rejects(fetchAll('u?p=1',{},async u=>({ok:true,json:async()=>[],headers:{get:()=>'<u?p=1>; rel="next"'}}),3),/excedeu/,'loops are bounded');
console.log('pr-reviews ok');

// four-agent protocol: Gemini and Muse reviews are read like ChatGPT's (leading newline tolerated); ours are not
{const c=(id,body)=>({id,body});
 assert.equal(agentOf(c(1,'\n## MUSE-REVIEW\n\n**Data:**')),'MUSE');assert.equal(agentOf(c(2,'## GEMINI-REVIEW — UT')),'GEMINI');assert.equal(agentOf(c(3,'## CHATGPT-REVIEW — x')),'CHATGPT');
 for(const b of ['## CLAUDE-REVIEW — x','## Claude Code — r','texto ## MUSE-REVIEW no meio','## MUSE-REVIEWER falso'])assert.equal(isReview(c(9,b)),false,b);
 assert.deepEqual(pending([c(10,'## MUSE-REVIEW'),c(11,'## GEMINI-REVIEW'),c(12,'## Claude Code')],{processed:[10]}).map(x=>x.id),[11]);
 console.log('pr-reviews: quatro agentes ok')}
