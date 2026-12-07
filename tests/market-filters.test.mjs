// Market filters batch 2 (mercado-filtros-2): AND of filters, real total, unknown age/contract never pass,
// sorting stable and complete, corrupt filter objects tolerated. Uses the real catalogue.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['team-org-data.js','league-base.js','leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','market-filters.js'])run(f);
const W=ctx.window,E=W.NexusEngine,F=W.NexusFilters,D=W.NEXUS_DATA;
// 1. pure match: AND, unknowns
const c={age:22,ovr:80,pot:88,fee:1e6,wage:8000,days:100};
assert.equal(F.match(c,{}),true);
assert.equal(F.match(c,{age:'21-24',minOvr:'75',maxFee:'2000000',expiring:'180'}),true,'all satisfied');
assert.equal(F.match(c,{age:'21-24',minOvr:'85'}),false,'one fails -> AND fails');
assert.equal(F.match({...c,age:null},{age:'u21'}),false,'unknown age never passes an age filter');
assert.equal(F.match({...c,age:null},{}),true,'unknown age is kept without an age filter');
assert.equal(F.match({...c,days:null},{expiring:'365'}),false,'unknown contract end is never "expiring"');
assert.equal(F.match({...c,days:-5},{expiring:'365'}),false,'already expired is not "expiring"');
assert.equal(F.match({...c,fee:0},{maxFee:'0'}),true,'"Sem taxa" = fee 0');
// 2. corrupt filters tolerated
assert.equal(JSON.stringify(F.clean({age:'abc',minOvr:'x',sort:'drop table'})),JSON.stringify(F.clean({})));
assert.equal(F.active(null),0);assert.equal(F.active({minOvr:'80',age:'29+'}),2);
// 3. dates
assert.equal(F.daysUntil('2027-01-11',new Date('2027-01-01T00:00:00Z')),10);
assert.equal(F.daysUntil('2027-02-30x',new Date()),null);assert.equal(F.daysUntil(null,new Date()),null);
// 4. real catalogue: AND equals intersection, total is real, sort complete and ordered
const s=E.initial(D.teams.find(t=>t.region==='Brazil').id);const today=E.gameDate(s);
const pool=D.players.filter(p=>E.R.includes(p.role)&&!s.roster.includes(p.id)).map(p=>{const v=E.player(s,p.id),q=E.quote(s,p.id);
 return {p,ctx:{age:v.age??null,ovr:E.rating(p),pot:v.potential,fee:q?.fee||0,wage:q?.weekly||0,days:F.daysUntil(p.contractEnd,today)}}});
assert.ok(pool.length>1000,'catalogue loaded');
const A={minOvr:'75'},B={age:'21-24'};
const a=new Set(F.apply(pool,A).map(x=>x.p.id)),b=new Set(F.apply(pool,B).map(x=>x.p.id)),ab=F.apply(pool,{...A,...B});
assert.equal(ab.length,[...a].filter(id=>b.has(id)).length,'AND = intersection');
assert.ok(ab.every(x=>x.ctx.ovr>=75&&x.ctx.age>=21&&x.ctx.age<=24));
const known=pool.filter(x=>x.ctx.age!==null).length;assert.ok(known>0&&known<=pool.length);
for(const k of F.SORTS){const r=F.apply(pool,{sort:k});assert.equal(r.length,pool.length,'sort keeps everyone: '+k)}
const young=F.apply(pool,{sort:'young'});const ages=young.map(x=>x.ctx.age);const firstNull=ages.indexOf(null);
assert.ok(firstNull===-1||ages.slice(firstNull).every(x=>x===null),'unknown ages last');
assert.ok(ages.filter(x=>x!==null).every((x,i,arr)=>i===0||arr[i-1]<=x),'ascending age');
const fee=F.apply(pool,{sort:'fee'});assert.ok(fee.every((x,i)=>i===0||fee[i-1].ctx.fee<=x.ctx.fee));
const exp=F.apply(pool,{expiring:'365'});assert.ok(exp.every(x=>x.ctx.days!==null&&x.ctx.days<=365));
// 5. deterministic (same state -> same order)
assert.equal(JSON.stringify(F.apply(pool,{sort:'pot'}).map(x=>x.p.id)),JSON.stringify(F.apply(pool,{sort:'pot'}).map(x=>x.p.id)));
// photo first: people with a photo lead, people without go last, each group keeps its order (stable), nothing is lost
{const L=[{n:'a'},{n:'b',photo:'x'},{n:'c'},{n:'d',photo:'y'}],r=F.photoFirst(L,p=>!!p.photo);
 assert.equal(r.map(x=>x.n).join(),'b,d,a,c');assert.equal(r.length,L.length);assert.equal(F.photoFirst([],()=>true).length,0)}
console.log(`market-filters ok: ${pool.length} no mercado, ${known} com idade conhecida, ${pool.filter(x=>x.ctx.days!==null).length} com término de contrato, ovr75∧21-24=${ab.length}, expira≤12m=${exp.length}`);

// A sort chosen by the player is never reordered by the photo preference.
assert.ok(readFileSync('ui-market.js','utf8').includes("F().clean(mkF).sort==='ovr'?F().photoFirst("),'photoFirst only on the default order');
