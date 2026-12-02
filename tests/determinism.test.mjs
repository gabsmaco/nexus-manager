// Determinism audit (CHATGPT-REVIEW P1, 2026-12-02 13:30): no game path may call Math.random; the same seed and
// decisions give the same save (strict text and semantic comparison), across several seeds, pause/reload/resume,
// and the comparison itself must detect a real divergence (negative cases).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(){
 const ctx=vm.createContext({window:{},console});
 const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 // Trap: count every Math.random call made inside the game context, with its call site.
 vm.runInContext(`globalThis.__calls=new Map();const __r=Math.random;Math.random=function(){const st=(new Error().stack||'').split('\\n').slice(2,4).map(x=>x.trim()).join(' <- ');__calls.set(st,(__calls.get(st)||0)+1);return __r()}`,ctx);
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','staff.js','transfer-talks.js','sim-long.js'])run(f);
 return {E:ctx.window.NexusEngine,calls:()=>[...vm.runInContext('__calls',ctx)]};
}
const {E,calls}=load();
const clone=o=>JSON.parse(JSON.stringify(o));
// Strict: identical text. On failure, the semantic comparison prints the first real difference.
// The semantic check walks both values and reports only the first differing path. (assert.deepStrictEqual on two
// whole saves builds a full text diff: ~10 GB in the negative cases, which killed the CI runner.)
function firstDiff(x,y,path='$'){
 if(Object.is(x,y))return null;
 if(typeof x!==typeof y||x===null||y===null||typeof x!=='object'||Array.isArray(x)!==Array.isArray(y))return path+': '+String(JSON.stringify(x)).slice(0,80)+' ≠ '+String(JSON.stringify(y)).slice(0,80);
 const keys=new Set([...Object.keys(x),...Object.keys(y)]);
 for(const k of keys){if(!(k in x)||!(k in y))return path+'.'+k+': '+(k in x?'only in first':'only in second');const d=firstDiff(x[k],y[k],path+'.'+k);if(d)return d}
 return null;
}
function same(a,b,msg){const A=JSON.stringify(a),B=JSON.stringify(b);if(A!==B){const d=firstDiff(JSON.parse(A),JSON.parse(B));if(d)assert.fail(msg+' (semantic): '+d);assert.fail(msg+': same content, different key order')}}

let base=E.initial('paiN Gaming');E.autoLine(s0());function s0(){return base}
const stopsOff=s=>{for(const k of ['choices','sponsor','playoffs','seasonEnd'])E.setStop(s,k,false)};

// 1. Every game path with an explicit seeded rng: zero Math.random calls.
{
 const s=clone(base),r=seed(1);
 for(const f of ['mechanics','role','rest','mechanics'])for(let d=0;d<3;d++){s.training=f;E.train(s)}
 for(let i=0;i<4;i++){assert.ok(E.draft(s));assert.ok(!E.simulate(s,false,r).error)}
 // Ultimate Team: packs and a card match with the same rng.
 s.sandbox=true;for(let i=0;i<12;i++)E.pack(s,r);
 s.squad={};for(const role of E.R){const c=s.cards.find(c=>c.role===role&&!Object.values(s.squad).includes(c.uid));if(c)s.squad[role]=c.uid}
 if(Object.keys(s.squad).length===5){const cr=E.simulate(s,true,r);assert.ok(!cr.error,cr.error)}
 // Season turn with the AI market, inbox replies, delegated multi-month run.
 E.delegate(s,'training','staff');E.delegate(s,'lineup','staff');stopsOff(s);
 E.advance(s,{mode:'season'},r);const ch=E.inbox(s).find(m=>m.choices.length&&!m.resolved);if(ch)E.inboxRespond(s,ch.id,ch.choices[0].id);
 assert.equal(E.newSeason(s),'');E.advance(s,{mode:'month'},r);
 const c=calls();assert.deepEqual(c,[],'Math.random called from game code:\n'+c.map(([k,v])=>v+'x '+k).join('\n'));
}

// 2. Same seed, same decisions -> same save; fast (stepper) == manual; five seeds.
for(const sd of [11,22,33,44,55]){
 const a=clone(base),b=clone(base);E.delegate(a,'training','staff');E.delegate(b,'training','staff');stopsOff(a);
 const ra=seed(sd),rb=seed(sd);const out=E.advance(a,{mode:'week'},ra);assert.ok(out.played>0);
 for(let i=0;i<out.played;i++){const f=E.staffFocus(b);b.training=f.focus;E.train(b);E.autoLine(b);assert.ok(E.draft(b));assert.ok(!E.simulate(b,false,rb).error)}
 delete a.delegation;delete b.delegation;same(a,b,'seed '+sd+': fast run equals manual run');
}

// 3. Pause, reload (save round trip) and resume == one uninterrupted run.
{
 const a=clone(base),b=clone(base);for(const x of [a,b]){E.delegate(x,'training','staff');stopsOff(x)}
 const until=a.day+20,ra=seed(99),rb=seed(99);
 E.advance(a,{mode:'week',untilDay:until},ra);
 let st=E.advanceStepper(b,{mode:'week',untilDay:until},rb);for(let k=0;k<3;k++)st.tick();
 const reloaded=clone(b);st=E.advanceStepper(reloaded,{mode:'week',untilDay:until},rb);while(!st.tick());
 same(a,reloaded,'pause + reload + resume equals one run');
}

// 4. Negative cases: the comparison detects a real divergence.
{
 const a=clone(base),b=clone(base);stopsOff(a);stopsOff(b);
 E.advance(a,{mode:'week'},seed(7));E.advance(b,{mode:'week'},seed(8));
 assert.throws(()=>same(a,b,'different seeds'),'different seeds must differ');
 const c=clone(base),d=clone(base);for(const x of [c,d])stopsOff(x);E.delegate(c,'training','staff');
 E.advance(c,{mode:'week'},seed(7));E.advance(d,{mode:'week'},seed(7));
 assert.throws(()=>same(c,d,'different training decision'),'a different decision must differ');
}

// 5. Invariants after a delegated season.
{
 const s=clone(base);E.delegate(s,'training','staff');E.delegate(s,'lineup','staff');stopsOff(s);
 const w0=s.wins+s.losses,out=E.advance(s,{mode:'season'},seed(123));
 assert.equal(s.wins+s.losses,w0+out.played,'every played match counted once');
 assert.ok(Number.isFinite(s.money));assert.equal(new Set(s.roster).size,s.roster.length);
 for(const id of Object.values(s.lineup))assert.ok(s.roster.includes(id),'lineup only from roster');
 for(const id of s.roster)assert.ok(s.career.contracts[id],'contract for '+id);
}
assert.deepEqual(calls(),[],'no Math.random anywhere in this suite');
console.log('determinism: 0 chamadas a Math.random, 5 sementes manual = rápido, pausa/recarga/retomada, casos negativos e invariantes ok');
