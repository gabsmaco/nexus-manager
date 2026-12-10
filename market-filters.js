// Market filters, batch 2 (queue: mercado-filtros-2). Pure helpers, reusable by any player list (market,
// scouting, academy): AND of every active filter over a context built per player. Facts vs simulation:
// age comes only from birthdate (unknown age never passes an age filter) and contract end only from the real
// contractEnd field (unknown never counts as "expiring"); overall, potential, fee and wage are simulated.
(function(){
"use strict";
const AGE={'':null,'u21':[0,20],'21-24':[21,24],'25-28':[25,28],'29+':[29,99]};
const SORTS={
 ovr:(a,b)=>b.ovr-a.ovr,
 pot:(a,b)=>b.pot-a.pot||b.ovr-a.ovr,
 young:(a,b)=>(a.age??999)-(b.age??999)||b.ovr-a.ovr, // unknown age goes last
 fee:(a,b)=>a.fee-b.fee||b.ovr-a.ovr,
 wage:(a,b)=>a.wage-b.wage||b.ovr-a.ovr,
 expiry:(a,b)=>(a.days??1e9)-(b.days??1e9)||b.ovr-a.ovr
};
const num=v=>{const n=Number(v);return v!==''&&v!=null&&Number.isFinite(n)?n:null};
// normalize a filter object coming from the UI or from an old save (corrupt fields are dropped)
function clean(f){f=f&&typeof f==='object'?f:{};
 return {age:Object.hasOwn(AGE,f.age)?f.age:'',minOvr:num(f.minOvr),minPot:num(f.minPot),maxFee:num(f.maxFee),maxWage:num(f.maxWage),
  expiring:num(f.expiring),sort:Object.hasOwn(SORTS,f.sort)?f.sort:'ovr'}}
function active(f){const c=clean(f);return ['minOvr','minPot','maxFee','maxWage','expiring'].filter(k=>c[k]!==null).length+(c.age?1:0)}
// ctx: {age:number|null, ovr, pot, fee, wage, days:number|null (days until contract end)}
function match(ctx,f){const c=clean(f),band=AGE[c.age];
 if(band&&!(ctx.age!==null&&ctx.age>=band[0]&&ctx.age<=band[1]))return false;
 if(c.minOvr!==null&&!(ctx.ovr>=c.minOvr))return false;
 if(c.minPot!==null&&!(ctx.pot>=c.minPot))return false;
 if(c.maxFee!==null&&!(ctx.fee<=c.maxFee))return false;
 if(c.maxWage!==null&&!(ctx.wage<=c.maxWage))return false;
 if(c.expiring!==null&&!(ctx.days!==null&&ctx.days>=0&&ctx.days<=c.expiring))return false;
 return true}
function daysUntil(dateStr,today){const t=typeof dateStr==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(dateStr)?Date.parse(dateStr+'T00:00:00Z'):NaN;
 return Number.isFinite(t)&&typeof today?.getTime==="function"&&Number.isFinite(today.getTime())?Math.floor((t-today.getTime())/864e5):null}
// list: [{p, ctx}] -> filtered + sorted copy (stable: ties keep catalogue order)
function apply(list,f){const c=clean(f),cmp=SORTS[c.sort];
 return list.map((x,i)=>[x,i]).filter(([x])=>match(x.ctx,c)).sort((a,b)=>cmp(a[0].ctx,b[0].ctx)||a[1]-b[1]).map(([x])=>x)}
// Stable partition: people with a photo first, people without last; each group keeps the order it came in.
function photoFirst(list,has){const a=[],b=[];for(const x of list)(has(x)?a:b).push(x);return a.concat(b)}
window.NexusFilters={AGE:Object.keys(AGE),SORTS:Object.keys(SORTS),clean,active,match,apply,daysUntil,photoFirst};
})();
