/* NEXUS — three team changes taken from the PandaScore audit (owner order 2026-12-09: apply only the safe ones).
   Safe = the player already exists in the catalogue with a single match, the club is in the catalogue, and nothing is created.
   Everything else from the audit stays out: players the catalogue does not have (7), one ambiguous name (Doran), and the six clubs
   outside the catalogue. Nothing is removed. IDs are kept; a saved career keeps its own squad (roster-apply rule).
   Idempotent: a move only happens while the player is still at the expected club, so a later roster source wins.
   Loaded right after roster-apply.js. Source: PandaScore (audit of 2026-12-09, tools/panda-roster-report.mjs); private use. */
(function(g){
 'use strict';
 const D=g.NEXUS_DATA;if(!D||D.mode!=='real'||!Array.isArray(D.players))return;
 const MOVES=[
  {id:'Aiming',from:'Kiwoom DRX',to:'KT Rolster'},
  {id:'Zven',from:null,to:'Cloud9'},
  {id:'APA (Eain Stearns)',from:null,to:'Cloud9'}];
 const teams=new Set((D.teams||[]).map(t=>t.id)),byId=new Map(D.players.map(p=>[p.id,p])),done=[];
 for(const m of MOVES){const p=byId.get(m.id);if(!p||!teams.has(m.to))continue;
  if((p.team==null?null:p.team)!==m.from)continue;
  if(m.from)p.teamLast=m.from;p.team=m.to;done.push(m.id)}
 D.pandaMoves={source:'PandaScore, auditoria de 2026-12-09',applied:done};
 g.NEXUS_PANDA_MOVES=MOVES;
})(window);
