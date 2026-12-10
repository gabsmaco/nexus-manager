/* Sales and incoming offers for OUR players (owner request, 2026-12-10).
   - The manager can put a player up for sale with an asking price, or take him off again.
   - Other clubs send offers for our players. They are FICTION of the game (simulated clubs, simulated money) and are derived
     from the state (week, team, player), never from Math.random: reloading the save shows the same offers. Listed players
     attract an offer every week around the asking price; unlisted ones only now and then, with a premium.
   - Accepting sells the player through E.sellPlayer (engine.js): out of roster and lineup, ownership to the buyer, money in.
   State lives in s.career.sales and is sanitised on every read (corrupted fields are dropped, never trusted).
   Wraps only the public NexusEngine API. */
(function(g){
 'use strict';
 const E=g.NexusEngine;if(!E)return;
 const MAX_CLOSED=200,MAX_SOLD=50,MIN_ROSTER=5,WEEK=7;
 const isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
 const safeInt=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h>>>0}
 // sanitised state; idempotent
 function sales(s){
  const c=E.migrateCareer?E.migrateCareer(s):(isObj(s.career)?s.career:(s.career={}));// migrate FIRST: the engine rebuilds an unversioned career and would drop our block
  if(!isObj(c.sales)||c.sales.v!==1)c.sales={v:1,listed:{},closed:[],sold:[]};
  const q=c.sales,roster=new Set(Array.isArray(s.roster)?s.roster:[]);
  const listed=Object.create(null);
  if(isObj(q.listed))for(const id of Object.keys(q.listed)){const l=q.listed[id];if(!roster.has(id)||!isObj(l))continue;if(!safeInt(l.ask,1000,100000000))continue;listed[id]={ask:l.ask,day:Number.isFinite(l.day)?l.day:0}}
  q.listed=listed;
  q.closed=Array.isArray(q.closed)?q.closed.filter(x=>typeof x==='string'&&x.length<120).slice(-MAX_CLOSED):[];
  q.sold=Array.isArray(q.sold)?q.sold.filter(x=>isObj(x)&&typeof x.id==='string'&&typeof x.club==='string'&&Number.isFinite(x.fee)).slice(0,MAX_SOLD):[];
  return q;
 }
 // market value of one of our players: the same formula the market uses to price a purchase
 E.saleValue=function(s,id){const p=E.P&&E.P[id];if(!p||!Array.isArray(s.roster)||!s.roster.includes(id))return null;
  return Math.max(1000,Math.round(E.price(p)*(.85+E.rating(p)/300)/1000)*1000)};
 E.saleList=function(s,id,ask){const q=sales(s),v=E.saleValue(s,id);if(v==null)return 'Jogador indisponível.';
  if(!safeInt(ask,1000,100000000))return 'Preço inválido.';if(ask<Math.round(v*.5)||ask>v*3)return 'O preço pedido deve ficar entre 50% e 300% do valor de mercado.';
  q.listed[id]={ask,day:s.day|0};return ''};
 E.saleUnlist=function(s,id){const q=sales(s);if(!q.listed[id])return 'Jogador não está à venda.';delete q.listed[id];return ''};
 E.saleListed=function(s){const q=sales(s);return Object.keys(q.listed).map(id=>({id,ask:q.listed[id].ask}))};
 // offers of the CURRENT week, derived from the state. An offer is identified by week:player:club and disappears when answered.
 E.saleOffers=function(s){
  const q=sales(s);if(!Array.isArray(s.roster)||s.roster.length<=MIN_ROSTER||!E.T)return [];
  const week=Math.floor((s.day|0)/WEEK),closed=new Set(q.closed),clubs=Object.keys(E.T).filter(id=>id!==s.team).sort(),out=[];
  if(!clubs.length)return out;
  const ranked=s.roster.map(id=>E.P[id]).filter(Boolean).sort((a,b)=>E.rating(b)-E.rating(a)||String(a.id).localeCompare(String(b.id)));
  const top=new Set(ranked.slice(0,3).map(p=>p.id));
  for(const p of ranked){
   const id=p.id,l=q.listed[id],v=E.saleValue(s,id);if(v==null)continue;
   const h=hash(s.team+'|'+week+'|'+id),slots=l?(h%3===0?2:1):((h%100)<(top.has(id)?22:7)?1:0);
   for(let k=0;k<slots;k++){
    const hk=hash(h+'|'+k),club=clubs[hk%clubs.length],key=week+':'+id+':'+club;
    if(closed.has(key)||out.some(o=>o.id===key))continue;
    const spread=((hk>>>8)%26)/100,fee=l?Math.round(l.ask*(.88+spread*.9)/1000)*1000:Math.round(v*(1.1+spread)/1000)*1000;
    out.push({id:key,player:id,club,fee,listed:!!l,ask:l?l.ask:null,value:v,week});
   }
  }
  return out;
 };
 E.saleAccept=function(s,offerId){const q=sales(s),o=E.saleOffers(s).find(x=>x.id===offerId);if(!o)return 'Essa proposta não está mais disponível.';
  const err=E.sellPlayer(s,o.player,o.club,o.fee);if(err)return err;
  q.closed.push(o.id);q.closed=q.closed.slice(-MAX_CLOSED);delete q.listed[o.player];
  q.sold.unshift({id:o.player,club:o.club,fee:o.fee,day:s.day|0});q.sold=q.sold.slice(0,MAX_SOLD);return ''};
 E.saleDecline=function(s,offerId){const q=sales(s);if(!E.saleOffers(s).some(x=>x.id===offerId))return 'Essa proposta não está mais disponível.';
  q.closed.push(offerId);q.closed=q.closed.slice(-MAX_CLOSED);return ''};
 E.saleInfo=function(s){const q=sales(s);return {listed:E.saleListed(s),offers:E.saleOffers(s),sold:q.sold.slice()}};
})(typeof window==='undefined'?globalThis:window);
