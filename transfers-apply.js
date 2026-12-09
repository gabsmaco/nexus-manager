/* NEXUS — transfer window 2027: applies the moves the rules of tools/transfers-apply.mjs let through (official, explicit destination,
   2 independent sources, player in the catalogue). Rumors are only exposed as labeled data (NEXUS_TRANSFERS.rumors) and never move
   anybody. Idempotent: a move happens only while the player is still at the expected club. Nothing is created or removed; ids kept;
   a saved career keeps its own squad (base data only, as roster-apply.js). Loaded after roster-apply.js and transfers-data.js. */
(function(g){
 'use strict';
 const D=g.NEXUS_DATA,T=g.NEXUS_TRANSFERS;if(!D||D.mode!=='real'||!Array.isArray(D.players)||!T||!Array.isArray(T.moves))return;
 const teams=new Set((D.teams||[]).map(t=>t.id)),byId=new Map(D.players.map(p=>[p.id,p])),done=[];
 for(const m of T.moves){const p=byId.get(m.id);if(!p||!teams.has(m.to))continue;
  if((p.team==null?null:p.team)!==(m.from==null?null:m.from))continue;
  if(m.from)p.teamLast=m.from;p.team=m.to;done.push(m.id)}
 D.transferLog={window:T.window,applied:done,rumors:(T.rumors||[]).length,ignored:(T.ignored||[]).length};
})(window);
