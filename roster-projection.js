/* NEXUS — projected starting rosters for a new 2027 career (owner's decision 2026-12-04, CHATGPT-REVIEW 7412804513):
   reports by press sources the owner declared trustworthy (status IMPRENSA in roster-data.js, e.g. Luis Showtana) shape
   the initial universe with the same weight as the Leaguepedia. They stay labelled as press projection, with source and
   date, never as an official announcement. Only players already in the catalogue move (no invented players, contracts
   or staff); each moved player leaves the previous club (no one in two starting rosters) and keeps the history.
   Applied once at load, idempotent; the new career's lineup uses the projected starters. Saves are not rewritten. */
(function(g){
 'use strict';
 const SHAPES=['CONFIRMADO','IMPRENSA'],ROLES=['top','jungle','mid','adc','sup'];
 const norm=x=>String(x??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s*\(.*\)\s*/,'').trim().toLowerCase();
 // entries that may shape the start: incoming starters with a shaping status; the latest publication wins per team/role
 function plan(R,season,players){
  const out={moves:[],starters:{},unresolved:[]},byId=new Map(),byName=new Map();
  for(const p of players){byId.set(p.id,p);const k=norm(p.id);if(!byName.has(k))byName.set(k,[]);byName.get(k).push(p)}
  const regions=R?.seasons?.[season]?.regions||{},seen=new Map();
  const list=[];for(const r of Object.values(regions))for(const e of (Array.isArray(r?.entries)?r.entries:[]))
   if(e&&SHAPES.includes(e.status)&&e.direction==='entrada'&&e.slot==='titular'&&ROLES.includes(e.role))list.push(e);
  list.sort((a,b)=>String(a.source?.published||'').localeCompare(String(b.source?.published||'')));
  for(const e of list){
   const cand=byId.get(e.player)?[byId.get(e.player)]:(byName.get(norm(e.player))||[]).filter(p=>p.role===e.role);
   if(cand.length!==1){out.unresolved.push({player:e.player,team:e.team,why:cand.length?'mais de um jogador com esse nome':'jogador fora do catálogo'});continue}
   const p=cand[0],prev=seen.get(p.id);if(prev&&prev.team!==e.team&&out.starters[prev.team]?.[prev.role]===p.id)delete out.starters[prev.team][prev.role];
   seen.set(p.id,{team:e.team,role:e.role});(out.starters[e.team]??={})[e.role]=p.id;
   out.moves=out.moves.filter(m=>m.id!==p.id);out.moves.push({id:p.id,role:e.role,from:p.team||null,to:e.team,status:e.status,source:e.source||null,entry:e.id||null});
  }
  return out;
 }
 function apply(D,R,season='2027'){
  if(!D||!Array.isArray(D.players))return {moves:[],starters:{},unresolved:[]};
  if(D.__projection?.season===season)return D.__projection;
  const pl=plan(R,season,D.players),byId=new Map(D.players.map(p=>[p.id,p]));
  for(const m of pl.moves){const p=byId.get(m.id);if(!p)continue;
   if(p.team!==m.to){m.from=p.team||null;p.team=m.to}
   p.projection={season,team:m.to,from:m.from,status:m.status,label:m.status==='IMPRENSA'?'projeção 2027 · imprensa':'confirmado',source:m.source};
   for(const t of D.teams||[])if(Array.isArray(t.roster)&&t.id!==m.to){const i=t.roster.indexOf(p.id);if(i>=0)t.roster.splice(i,1)}}
  Object.defineProperty(D,'__projection',{value:{season,...pl},enumerable:false,configurable:true});
  return D.__projection;
 }
 const api={SHAPES,plan,apply,info:()=>g.NEXUS_DATA?.__projection||null};
 g.NexusProjection=api;
 const D=g.NEXUS_DATA,R=g.NEXUS_ROSTER_DATA;if(D&&R)apply(D,R);
 // a new career starts with the projected starters of its club (they are in its roster after apply)
 const E=g.NexusEngine;
 if(E&&typeof E.initial==='function'&&!E.initial.__projection){const base=E.initial;
  E.initial=function(id){const s=base.apply(this,arguments);const st=api.info()?.starters?.[s.team];
   if(st)for(const [r,pid] of Object.entries(st))if(s.roster.includes(pid))s.lineup[r]=pid;return s};
  E.initial.__projection=true}
})(typeof window!=='undefined'?window:globalThis);
