/* "Folga na rodada N" (plan 095-H): the round counter shows the NEXT round the player's team plays in, so after a bye it jumps ("rodada 3 de 14 after one match").
   The schedule marks a round without the team's game as a bye (only happens with an odd number of teams in the league). This only words that fact; the engine
   supplies the rounds in seasonInfo().byes. Pure: window.NexusRoundNote.text(info). */
(function(g){
 'use strict';
 function text(info){
  const b=info&&Array.isArray(info.byes)?info.byes.filter(n=>Number.isFinite(n)):[];
  if(!b.length||info.finished||info.phase==='playoffs')return '';
  const list=b.length===1?String(b[0]):b.slice(0,-1).join(', ')+' e '+b[b.length-1];
  return (b.length===1?'Folga na rodada ':'Folgas nas rodadas ')+list+': a liga tem número ímpar de times e o seu time não joga '+(b.length===1?'nessa rodada':'nessas rodadas')+'. Por isso o contador pode pular.';
 }
 g.NexusRoundNote={text};
})(typeof window!=='undefined'?window:globalThis);
