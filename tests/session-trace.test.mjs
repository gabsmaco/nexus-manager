// DOM Session Trace (queue: session-trace): allowlist only, never throws, bounded, NDJSON round trip, replay steps.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({console});vm.runInContext(readFileSync('session-trace.js','utf8'),ctx,{filename:'session-trace.js'});
const {createTrace,parse,replaySteps,sessionMode}=ctx.NexusTraceLib;
let clock=1000;const tr=createTrace({now:()=>clock,max:5});
// allowed events keep only allowlisted fields
assert.equal(tr.record('nav',{page:'market',name:'Fulano',email:'x'}),true);
assert.deepEqual(JSON.parse(JSON.stringify(tr.list()[0])),{v:1,t:0,seq:1,type:'nav',page:'market'});
// forbidden content is dropped: free text, keys, ids with spaces/accents, error messages, unknown types
const before=tr.size;
for(const [type,f] of [['key',{code:'KeyA'}],['input',{value:'senha'}],['nav',{page:'Página com espaço'}],['action',{a:'go"><script>'}],['error',{kind:'TypeError: Cannot read player Fulano'}],['save',{ok:'yes',where:'x'}]])tr.record(type,f);
assert.equal(tr.size,before,'events whose main field was rejected are dropped, not kept empty');
const types=tr.list().map(e=>e.type);assert.ok(!types.includes('key')&&!types.includes('input'));
for(const e of tr.list())for(const v of Object.values(e))if(typeof v==='string')assert.ok(!/\s|Fulano|senha|script/.test(v),'no free text: '+v);
// never throws, even with hostile input
for(const x of [null,undefined,42,{toString(){throw 1}},Object.create(null)])assert.doesNotThrow(()=>tr.record('nav',x));
assert.doesNotThrow(()=>tr.record({},{}));
// bounded ring
for(let i=0;i<20;i++){clock+=10;tr.record('mark',{label:'m'+i})}
assert.equal(tr.size,5);assert.equal(tr.list().at(-1).label,'m19');
// outcome + cursor (MUSE-LIVE-TRACE-01): fixed enums, local correlation, export since cursor
const t3=createTrace({now:()=>0});
t3.record('action',{a:'pack',page:'cards',corr:1});
t3.record('outcome',{a:'pack',page:'cards',result:'refused',reason:'insufficient-coins',corr:1,note:'texto livre'});
t3.record('outcome',{a:'pack',result:'talvez',reason:'porque sim',corr:2});
assert.equal(t3.size,2,'invalid outcome enum is dropped');
assert.equal(t3.cursor,2);assert.equal(t3.listSince(1).length,1);
assert.match(t3.ndjsonSince(1),/insufficient-coins/);assert.ok(!/texto livre/.test(t3.ndjson()));
assert.equal(parse(t3.ndjson()).events.length,2,'seq/outcome round trip');
// unconfirmed actions are unknown, never presumed ok (ChatGPT 7453506326)
t3.record('outcome',{a:'utrecovery',page:'cards',result:'unknown',reason:'unknown',corr:3});
assert.equal(parse(t3.ndjson()).events.at(-1).result,'unknown');
// per-action tokens (ChatGPT 7453653939): A times out as unknown, B starts, A confirms late with same corr
const tt=createTrace({now:()=>0});
const tokA=tt.begin('pack','cards'),tokB=tt.begin('utrecovery','cards');
assert.notEqual(tokA.corr,tokB.corr);
assert.equal(tt.markUnknown(tokA),true,'A settles as unknown on timeout');
assert.equal(tt.markUnknown(tokA),false,'unknown is recorded once');
assert.equal(tt.confirmOutcome(tokA,'ok','none'),true,'late confirmation after unknown, same corr');
assert.equal(tt.confirmOutcome(tokA,'ok','none'),false,'settled action never confirms twice');
assert.equal(tt.confirmOutcome(tokB,'refused','insufficient-coins'),true,'B settles independently');
const outs=tt.list().filter(e=>e.type==='outcome').map(e=>[e.a,e.result,e.corr]);
assert.deepEqual(JSON.parse(JSON.stringify(outs)),[['pack','unknown',tokA.corr],['pack','ok',tokA.corr],['utrecovery','refused',tokB.corr]]);
assert.equal(tt.pendingSize,0);
// legacy confirmOutcome(result,reason) is refused: ambiguous under overlap, settles nothing
const tokC=tt.begin('utcomplete','cards');
assert.equal(tt.confirmOutcome('ok','none'),false,'legacy form refused');
assert.equal(tt.pendingSize,1,'legacy form settled nothing');
// toast path: sole pending settles, simultaneous pendings do not
assert.equal(tt.confirmSolePending('refused','incomplete-squad'),true,'sole pending settles');
assert.equal(tt.list().at(-1).corr,tokC.corr);
const tokD=tt.begin('pack','cards'),tokE=tt.begin('utrecovery','cards');
assert.equal(tt.confirmSolePending('refused','insufficient-coins'),false,'ambiguous toast settles nothing');
assert.equal(tt.pendingSize,2);
// generic toast with a sole pending action is diagnostic only: unknown recorded, action NOT settled,
// and a later handler confirmation still lands on the same corr (never liquidated as ok by the toast)
const tg=createTrace({now:()=>0}),tokG=tg.begin('utauto','cards');
assert.equal(tg.diagnoseSolePending(),true,'generic toast records a diagnostic');
assert.equal(tg.pendingSize,1,'diagnostic does not settle the action');
assert.deepEqual(JSON.parse(JSON.stringify(tg.list().at(-1))),{v:1,t:0,seq:2,type:'outcome',a:'utauto',page:'cards',result:'unknown',reason:'unknown',corr:tokG.corr});
assert.equal(tg.diagnoseSolePending(),false,'diagnostic recorded once');
assert.equal(tg.confirmOutcome(tokG,'ok','none'),true,'late handler confirmation after diagnostic');
assert.equal(tg.pendingSize,0);
const tokH=tg.begin('pack','cards'),tokI=tg.begin('utrecovery','cards');
assert.equal(tg.diagnoseSolePending(),false,'ambiguous generic toast diagnoses nothing');
assert.equal(tg.pendingSize,2);
// simultaneous ops settle independently, out of order, refusals included
assert.equal(tt.confirmOutcome(tokE,'ok','none'),true);
assert.equal(tt.confirmOutcome(tokD,'refused','insufficient-coins'),true);
assert.deepEqual(JSON.parse(JSON.stringify(tt.list().filter(e=>e.type==='outcome').slice(-2).map(e=>[e.a,e.result,e.corr]))),
 [['utrecovery','ok',tokE.corr],['pack','refused',tokD.corr]]);
// settled set is bounded/pruned
const tp=createTrace({now:()=>0,maxSettled:3});
for(let i=0;i<6;i++){const tk=tp.begin('pack','cards');assert.equal(tp.confirmOutcome(tk,'ok','none'),true)}
assert.ok(tp.settledSize<=3,'settled corrs pruned to the limit');
// session mode isolation (Gemini gate): only ?demo=1 is demo; ?trace=1 alone is real
assert.equal(sessionMode('?demo=1'),'demo');
assert.equal(sessionMode('?trace=1'),'real');
assert.equal(sessionMode('?demo=1&trace=1'),'demo');
assert.equal(sessionMode('?demo=0'),'real');
const tm=createTrace({now:()=>0});
tm.record('session',{build:'154fa39',ua:'desktop',mode:'demo'});
tm.record('session',{build:'154fa39',ua:'desktop',mode:'real'});
assert.deepEqual(JSON.parse(JSON.stringify(tm.list().map(e=>e.mode))),['demo','real']);
assert.equal(parse(tm.ndjson()).events.length,2,'valid modes round trip');
assert.deepEqual([...parse('{"v":1,"t":0,"type":"session","build":"154fa39","ua":"desktop","mode":"sandbox"}\n').bad],[1],'invalid mode rejected, not repaired');
// pause / clear
tr.pause();assert.equal(tr.record('mark',{label:'x'}),false);tr.resume();tr.clear();assert.equal(tr.size,0);assert.equal(tr.ndjson(),'');
// NDJSON round trip + fixture: valid lines accepted, tampered lines rejected (not repaired)
const fx=readFileSync('tests/fixtures/trace-sample.ndjson','utf8');const p=parse(fx);
assert.equal(p.events.length,7);assert.deepEqual([...p.bad],[]);
const t2=createTrace({now:()=>0});for(const e of p.events){const {v,t,type,...f}=e;t2.record(type,f)}
assert.equal(parse(t2.ndjson()).events.length,7);
const tampered=fx+'{"v":1,"t":9,"type":"nav","page":"ut","note":"texto livre"}\n{"v":2,"t":1,"type":"nav","page":"ut"}\nnão é json\n';
assert.deepEqual([...parse(tampered).bad],[8,9,10]);
// replay steps: deterministic sequence of clicks and checkpoints from the fixture
assert.deepEqual(JSON.parse(JSON.stringify(replaySteps(p.events))),[
 {click:'#nav button[data-id="market"]',expect:{page:'market'}},{click:'[data-a="mkclear"]',on:'market'},
 {click:'#nav button[data-id="ut"]',expect:{page:'ut'}},{click:'[data-a="pack"]',on:'ut'},{checkpoint:'pacote-aberto'}]);
// the trace module never touches game randomness or state
const src=readFileSync('session-trace.js','utf8');assert.ok(!/Math\.random|E\.simulate|localStorage\.setItem|NexusEngine/.test(src));
assert.ok(!/outcome\('ok'/.test(src),'click wiring never infers ok');
assert.match(src,/markUnknown\(token\)/,'unconfirmed action settles as unknown via its token');
assert.match(src,/confirmOutcome/,'handlers can explicitly confirm success');
assert.ok(!/confirmOutcome\(result,reason\)/.test(src.replace(/\/\/.*$/gm,'')),'no legacy ambiguous call in wiring');
assert.match(src,/confirmSolePending/,'known toast settles only a sole pending action');
assert.match(src,/else tr\.diagnoseSolePending\(\)/,'generic toast is diagnostic unknown, never ok');
assert.ok(!/NexusStore\?\.status\(\)\.where/.test(src),'save where comes from its own Promise, not global status');
assert.match(src,/w=v&&typeof v==='object'\?v\.where/,'save records the where of its own result');
assert.match(src,/addEventListener\('click'/,'trace listens on window capture, before stopImmediatePropagation handlers');
const ut=readFileSync('ui-ut.js','utf8');
assert.ok(!/confirmOutcome\?\.\('(ok|error)'/.test(ut),'ui-ut never confirms without a token');
assert.match(ut,/traceDone\(tok,persisted/,'economic success confirmed only after persistence');
assert.match(ut,/const \{x,persisted\}=await utTransact\(d=>\{d\.squad/,'utauto captures the real transaction result');
assert.match(ut,/traceDone\(tok,persisted,x\);toast\(persisted\?/,'utauto trace/toast follow real persistence');
assert.ok(!/traceDone\(tok,true/.test(ut),'utauto never confirms ok unconditionally');
assert.match(src,/const DB='dom-trace-'\+mode/,'persistence isolated by mode');
assert.match(src,/const sid=mode\+'-s'\+Date\.now\(\)/,'session id prefixed by mode');
assert.match(src,/mode\}\);/,'browser session event carries mode');
console.log('session-trace ok');
