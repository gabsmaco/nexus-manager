/* NEXUS — player development, club reputation and sponsorships.
   Original module. Loaded after engine.js; wraps only the public NexusEngine API.
   Ages come from real birthdates in the data; growth, potential, reputation and
   sponsor values are SIMULATED. Sponsor brands are fictional. */
(function(g){
 "use strict";
 const E=g.NexusEngine;if(!E)throw Error("career-growth.js requires engine.js");
 const {D,R,P}=E,basePlayer=E.player,baseTrain=E.train,baseSimulate=E.simulate,baseInitial=E.initial;
 const own=(o,k)=>o&&Object.prototype.hasOwnProperty.call(o,k);
 const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
 const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
 const fin=(x,d=0)=>Number.isFinite(x)?x:d;
 const EPOCH=Date.UTC(2027,0,1),DAY=864e5;

 // Deterministic hash → [0,1). Same save + same day = same outcome, so saves and tests reproduce.
 function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
 const unit=str=>hash(str)/4294967296;

 /* ---------- Age ---------- */
 function gameDate(s){return new Date(EPOCH+(Math.max(1,fin(s.day,1))-1)*DAY)}
 function ageOf(p,s){
  const b=typeof p?.birthdate==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(p.birthdate)?Date.parse(p.birthdate+"T00:00:00Z"):NaN;
  if(!Number.isFinite(b))return null; // unknown age: never invented
  const a=(gameDate(s).getTime()-b)/(365.25*DAY);
  return a>12&&a<60?a:null;
 }
 // Weekly rating change before modifiers, by age. Peak window 23-26.
 function ageRate(a){
  if(a===null)return 0;
  if(a<20)return .9;if(a<22)return .6;if(a<24)return .35;if(a<26)return .15;if(a<27)return 0;
  if(a<29)return -.15;if(a<31)return -.3;return -.5;
 }
 function ceilingRange(a){
  if(a===null)return [2,6];if(a<20)return [6,14];if(a<23)return [3,9];if(a<26)return [1,5];return [0,2];
 }

 /* ---------- State migration ---------- */
 function migrateGrowth(s){
  if(!isObj(s.growth)||s.growth.version!==1)s.growth={version:1,delta:{},potential:{},history:{},bench:{},nextDay:fin(s.day,1)+7};
  const q=s.growth;
  for(const k of ["delta","potential","history","bench"])if(!isObj(q[k]))q[k]={};
  if(!Number.isInteger(q.nextDay)||q.nextDay<1)q.nextDay=fin(s.day,1)+7;
  for(const k of Object.keys(q.delta))if(!Number.isFinite(q.delta[k]))delete q.delta[k];
  return q;
 }
 function migrateSponsors(s){
  if(!isObj(s.sponsors)||s.sponsors.version!==1)s.sponsors={version:1,active:[],offers:[],nextOffer:fin(s.day,1),payDay:fin(s.day,1)+7,seq:0,titlesPaid:[],earned:0};
  const q=s.sponsors;
  if(!Array.isArray(q.active))q.active=[];if(!Array.isArray(q.offers))q.offers=[];if(!Array.isArray(q.titlesPaid))q.titlesPaid=[];
  // Filter in place: callers may hold a reference to these arrays.
  for(const k of ["active","offers"])for(let i=q[k].length-1;i>=0;i--)if(!validDeal(q[k][i]))q[k].splice(i,1);
  for(const k of ["nextOffer","payDay","seq"])if(!Number.isInteger(q[k])||q[k]<0)q[k]=k==="seq"?0:fin(s.day,1)+(k==="payDay"?7:0);
  if(!Number.isFinite(q.earned)||q.earned<0)q.earned=0;
  return q;
 }
 const SLOTS={master:{label:"Patrocínio master",days:120,weekly:[22000,900],win:[9000,160],title:[300000,6000]},
  camisa:{label:"Patrocínio de camisa",days:90,weekly:[11000,450],win:[4500,80],title:[120000,2500]},
  parceiro:{label:"Parceiro oficial",days:60,weekly:[4000,190],win:[1500,30],title:[40000,900]}};
 function validDeal(d){return isObj(d)&&own(SLOTS,d.slot)&&typeof d.id==="string"&&typeof d.brand==="string"
  &&[d.weekly,d.win,d.title].every(x=>Number.isFinite(x)&&x>=0&&x<1e8)&&Number.isInteger(d.until)}

 /* ---------- Player development ---------- */
 function potentialOf(s,id,base,a){
  const q=migrateGrowth(s);
  if(!Number.isFinite(q.potential[id])){const [lo,hi]=ceilingRange(a);q.potential[id]=Math.round(cap(base+lo+(hi-lo)*unit("pot:"+id),45,99))}
  return q.potential[id];
 }
 E.player=function(s,id){
  const p=basePlayer(s,id);if(!p)return p;
  const q=migrateGrowth(s),a=ageOf(P[id],s),delta=fin(q.delta[id]);
  const explicit=s.edits?.[id]?.potential;
  const potential=Number.isFinite(explicit)?explicit:potentialOf(s,id,p.rating,a);
  const rating=Math.round(cap(p.rating+delta,40,99));
  return {...p,rating,baseRating:p.rating,growth:Math.round(delta*10)/10,potential:Math.max(potential,rating),
   age:a===null?null:Math.floor(a),overall:Math.round(rating*(.65+.35*p.prof/100))};
 };
 function developWeek(s,day){
  const q=migrateGrowth(s),starters=new Set(Object.values(s.lineup||{}));
  for(const id of s.roster||[]){
   if(!P[id])continue;
   const p=basePlayer(s,id);if(!p)continue;
   const a=ageOf(P[id],s),pot=potentialOf(s,id,p.rating,a),delta=fin(q.delta[id]),now=p.rating+delta;
   let rate=ageRate(a);
   if(rate>0){
    rate*=cap((pot-now)/6,0,1);                             // slows down near the ceiling
    if(s.training==="mechanics")rate*=1.25;
    rate*=starters.has(id)?1.2:.6;                          // playing time matters
   }
   const benchWeeks=starters.has(id)?0:fin(q.bench[id])+1;q.bench[id]=benchWeeks;
   const rust=benchWeeks>3?-.1:0;                           // long bench spells cost sharpness
   const morale=(fin(p.morale,75)-50)/100*.3;
   const noise=(unit("dev:"+s.team+":"+id+":"+day)-.5)*.5;
   const next=cap(delta+rate+rust+morale+noise,45-p.rating,Math.max(pot,p.rating)-p.rating);
   q.delta[id]=Math.round(next*100)/100;
   const h=Array.isArray(q.history[id])?q.history[id]:[];
   h.push({day,rating:Math.round(p.rating+q.delta[id])});if(h.length>30)h.splice(0,h.length-30);q.history[id]=h;
  }
 }

 /* ---------- Reputation ---------- */
 E.reputation=function(s){
  const xs=E.lineup(s).map(x=>x[1].overall),avg=xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:60;
  const info=E.seasonInfo?E.seasonInfo(s):null,row=info?.standings?.find(x=>x.id===s.team);
  const games=row?row.wins+row.losses:0,wr=games?row.wins/games:.5;
  const titles=(info?.archives||[]).filter(a=>a.champion===s.team).length+(info?.playoffs?.champion===s.team?1:0);
  return Math.round(cap(20+(avg-60)*2.4+(wr-.5)*40+titles*8,0,100));
 };

 /* ---------- Sponsorships ---------- */
 const BRANDS=["Voltara Energia","Aurorel Telecom","Kairo Banco Digital","Pulsar Periféricos","Nebulosa Cloud","Tupã Bebidas",
  "Orionis Seguros","Cobaltar Motors","Lumenix Apps","Ipê Mobile","Vértice Hardware","Maréa Delivery","Jacarandá Moda","Quasar Games"];
 const round1k=n=>Math.round(n/1000)*1000;
 function makeOffer(s,slot,day){
  const q=migrateSponsors(s),rep=E.reputation(s),cfg=SLOTS[slot],r=unit("offer:"+s.team+":"+slot+":"+day+":"+q.seq);
  const k=.85+.3*r;q.seq++;
  return {id:"sp"+q.seq+"-"+day,slot,brand:BRANDS[hash(slot+day+":"+q.seq)%BRANDS.length],reputation:rep,
   weekly:round1k((cfg.weekly[0]+cfg.weekly[1]*rep)*k),win:round1k((cfg.win[0]+cfg.win[1]*rep)*k),
   title:round1k((cfg.title[0]+cfg.title[1]*rep)*k),days:cfg.days,expires:day+10,until:day+10};
 }
 function refreshOffers(s){
  const q=migrateSponsors(s),day=fin(s.day,1);
  q.offers=q.offers.filter(o=>o.expires>=day);
  if(day<q.nextOffer)return;
  const taken=new Set([...q.active.map(d=>d.slot),...q.offers.map(o=>o.slot)]);
  for(const slot of Object.keys(SLOTS))if(!taken.has(slot)){const o=makeOffer(s,slot,day);q.offers.push(o)}
  q.nextOffer=day+14;
 }
 function credit(s,label,amount){
  if(s.sandbox||!(amount>0))return 0;
  s.money+=amount;const c=E.migrateCareer(s);c.earned=fin(c.earned)+amount;
  c.ledger.unshift({day:s.day,label,amount});if(c.ledger.length>150)c.ledger.length=150;
  migrateSponsors(s).earned+=amount;return amount;
 }
 function payWeeks(s){
  const q=migrateSponsors(s);
  while(q.payDay<=s.day){
   for(const d of q.active)if(d.until>=q.payDay)credit(s,"Patrocínio: "+d.brand+" ("+SLOTS[d.slot].label.toLowerCase()+")",d.weekly);
   q.active=q.active.filter(d=>d.until>q.payDay);
   q.payDay+=7;
  }
 }
 E.sponsorInfo=function(s){
  refreshOffers(s);const q=migrateSponsors(s);
  return {reputation:E.reputation(s),active:q.active.map(d=>({...d,label:SLOTS[d.slot].label})),offers:q.offers.map(o=>({...o,label:SLOTS[o.slot].label})),
   weekly:q.active.reduce((n,d)=>n+d.weekly,0),earned:q.earned,nextOffer:q.nextOffer,slots:Object.keys(SLOTS)};
 };
 E.acceptSponsor=function(s,offerId){
  const q=migrateSponsors(s),i=q.offers.findIndex(o=>o.id===offerId);
  if(i<0)return "Proposta não existe mais.";
  const o=q.offers[i];if(o.expires<s.day){q.offers.splice(i,1);return "Proposta expirada."}
  if(q.active.some(d=>d.slot===o.slot))return "Já existe um contrato nessa cota.";
  q.offers.splice(i,1);q.active.push({...o,signed:s.day,until:s.day+o.days});
  s.log?.unshift("Patrocínio assinado: "+o.brand);return "";
 };
 E.rejectSponsor=function(s,offerId){const q=migrateSponsors(s),n=q.offers.length;q.offers=q.offers.filter(o=>o.id!==offerId);return q.offers.length<n?"":"Proposta não existe mais."};

 /* ---------- Hooks ---------- */
 function tick(s){
  const q=migrateGrowth(s);
  while(q.nextDay<=s.day){developWeek(s,q.nextDay);q.nextDay+=7}
  payWeeks(s);refreshOffers(s);
 }
 // The legacy daily mechanics roll (18%/day, Math.random, potential = rating+6) inflated whole rosters to 99
 // and broke determinism. Rating development now happens only in developWeek; legacy rating edits from
 // training are rolled back here. Other edits (morale, fatigue, potential) are untouched.
 E.train=function(s){
  const keep={},had={},prior=Object.keys(s.edits||{});for(const id of s.roster||[]){keep[id]=s.edits?.[id]?.rating;had[id]=!!s.edits?.[id]}
  const r=baseTrain(s);
  // The rollback must leave no trace of the legacy random roll, or saves would depend on Math.random:
  // restore ratings, drop objects the roll created, and keep key order independent of who rolled.
  for(const id of Object.keys(keep)){const e=s.edits?.[id];if(!e||e.rating===keep[id])continue;if(keep[id]===undefined)delete e.rating;else e.rating=keep[id];if(!had[id]&&!Object.keys(e).length)delete s.edits[id]}
  if(s.edits){const order=[...prior,...(s.roster||[]),...Object.keys(s.edits)],next={};for(const k of order)if(k in s.edits&&!(k in next))next[k]=s.edits[k];s.edits=next}
  tick(s);return r;
 };
 E.simulate=function(s,card=false,rng=Math.random){
  const result=baseSimulate(s,card,rng);
  if(result&&!result.error&&!card){
   tick(s);
   const q=migrateSponsors(s);
   if(result.win)for(const d of q.active)if(d.until>=s.day)credit(s,"Bônus de vitória: "+d.brand,d.win);
   const info=E.seasonInfo?.(s);
   if(info?.finished&&info.playoffs?.champion===s.team&&!q.titlesPaid.includes(info.number)){
    q.titlesPaid.push(info.number);
    for(const d of q.active)if(d.until>=s.day)credit(s,"Bônus de título: "+d.brand,d.title);
   }
  }
  return result;
 };
 E.initial=function(id){const s=baseInitial(id);migrateGrowth(s);migrateSponsors(s);refreshOffers(s);return s};
 E.migrateGrowth=s=>{migrateGrowth(s);migrateSponsors(s);return s};
 E.playerAge=ageOf;E.gameDate=gameDate;E.growthHistory=(s,id)=>(migrateGrowth(s).history[id]||[]).slice();
 E.SPONSOR_SLOTS=SLOTS;
})(typeof window==='undefined'?globalThis:window);
