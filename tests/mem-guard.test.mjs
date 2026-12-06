// mem-guard limits and pause/resume, with injected readers: no real memory exhaustion, no real waiting.
import assert from 'node:assert/strict';
import {memStatus,check,waitForMargin,DEFAULT_MIN_GB} from '../tools/mem-guard.mjs';
const GB=2**30,mem=gb=>()=>({free:gb*GB,total:12*GB});
delete process.env.NEXUS_MIN_FREE_GB;delete process.env.NEXUS_MAX_PAGES_IN;
assert.equal(DEFAULT_MIN_GB,1,'authorised floor is 1 GB');
assert.equal(memStatus(undefined,mem(1.2)).ok,true);assert.equal(memStatus(undefined,mem(0.9)).ok,false);
assert.equal(memStatus(undefined,mem(1)).ok,true,'floor inclusive');
assert.equal(memStatus(2.5,mem(2)).ok,false,'explicit threshold still honoured');
process.env.NEXUS_MIN_FREE_GB='3';assert.equal(memStatus(undefined,mem(2)).min,3);delete process.env.NEXUS_MIN_FREE_GB;
// paging: sustained page-ins postpone even with free RAM; unmeasurable paging does not block
assert.equal(check({readMem:mem(4),readPaging:()=>50}).ok,true);
const p=check({readMem:mem(4),readPaging:()=>800});assert.equal(p.ok,false);assert.equal(p.reason,'paginação sustentada');
assert.equal(check({readMem:mem(4),readPaging:()=>null}).ok,true,'non-Windows or error: RAM floor only');
let probed=false;const low=check({readMem:mem(0.5),readPaging:()=>{probed=true;return 0}});
assert.equal(low.ok,false);assert.equal(low.reason,'memória disponível abaixo do piso');assert.equal(probed,false,'no paging probe below the floor');
// pause and resume: low, low, then recovered on attempt 3; never sleeps after the last attempt
{const seq=[0.5,0.7,2];let i=0,slept=0;const r=await waitForMargin({readMem:()=>({free:seq[Math.min(i++,2)]*GB,total:12*GB}),readPaging:()=>0,sleep:async()=>{slept++},tries:5});
 assert.equal(r.ok,true);assert.equal(r.attempts,3);assert.equal(slept,2);}
{let slept=0;const r=await waitForMargin({readMem:mem(0.3),readPaging:()=>0,sleep:async()=>{slept++},tries:3});
 assert.equal(r.ok,false);assert.equal(r.attempts,3);assert.equal(slept,2,'gives up after the last attempt');}
console.log('mem-guard ok');
