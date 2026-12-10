/* "Por que perdi?" (owner plan 095-B): 2-3 plain sentences built ONLY from numbers the match report already holds (gold at minute 15 and at the end, dragons,
   Barons, towers, vision, the player with most deaths, the pre-match estimate). No cause is invented: when the numbers do not separate the teams it says
   so. The tip is a suggestion tied to the biggest measured gap, not a certainty. Pure function: window.NexusWhy.explain(result, myTeamName). */
(function(g){
 'use strict';
 const num=v=>Number.isFinite(v)?v:null,fmt=n=>Math.abs(Math.round(n)).toLocaleString('pt-BR');
 function explain(r,my){
  const rep=r&&r.report;if(!rep||!Array.isArray(rep.teams)||!rep.blue||!rep.red)return null;
  const me=rep.teams[0]===my?0:rep.teams[1]===my?1:0,A=me===0?rep.blue:rep.red,B=me===0?rep.red:rep.blue,mine=me===0?'blue':'red',win=!!r.win;
  const snaps=Array.isArray(rep.snapshots)?rep.snapshots:[];const s15=snaps.find(x=>x&&x.minute>=15)||null;
  const gold15=s15&&num(s15[mine])!=null?s15[mine]-s15[me===0?'red':'blue']:null,goldEnd=num(A.gold)!=null&&num(B.gold)!=null?A.gold-B.gold:null;
  const facts=[];// {w: weight (how much it separates the teams, in comparable units), text, tip}
  if(gold15!=null&&Math.abs(gold15)>=800)facts.push({k:'gold',w:Math.abs(gold15)/1000,good:gold15>0,text:gold15<0?`aos 15 min seu time estava ${fmt(gold15)} de ouro atrás`:`aos 15 min seu time estava ${fmt(gold15)} de ouro à frente`,tip:'Reforce o começo da partida: rotas com mais pressão e um jungler que ajude as rotas perdedoras.'});
  const dr=num(A.dragons)!=null&&num(B.dragons)!=null?A.dragons-B.dragons:0,br=num(A.barons)!=null&&num(B.barons)!=null?A.barons-B.barons:0;
  if(Math.abs(br)>=1)facts.push({k:'baron',w:Math.abs(br)*2.2,good:br>0,text:br<0?`o adversário levou ${B.barons} Barão(ões) contra ${A.barons}`:`seu time levou ${A.barons} Barão(ões) contra ${B.barons}`,tip:'Depois de vencer uma luta, converta em objetivo: Barão e torres antes de dispersar.'});
  if(Math.abs(dr)>=2)facts.push({k:'drag',w:Math.abs(dr)*.9,good:dr>0,text:dr<0?`o adversário pegou ${B.dragons} dragões contra ${A.dragons}`:`seu time pegou ${A.dragons} dragões contra ${B.dragons}`,tip:'Priorize o controle de visão e a chegada ao dragão antes do adversário.'});
  const tw=num(A.towers)!=null&&num(B.towers)!=null?A.towers-B.towers:0;
  if(Math.abs(tw)>=3)facts.push({k:'tower',w:Math.abs(tw)*.5,good:tw>0,text:tw<0?`foram ${B.towers} torres do adversário contra ${A.towers} suas`:`foram ${A.towers} torres suas contra ${B.towers}`,tip:'Proteja as torres das rotas laterais e evite trocas de torre desfavoráveis.'});
  const vs=num(A.vision)!=null&&num(B.vision)!=null?A.vision-B.vision:0;
  if(Math.abs(vs)>=12)facts.push({k:'vision',w:Math.abs(vs)/14,good:vs>0,text:vs<0?`a visão do adversário foi maior (${B.vision} contra ${A.vision})`:`sua visão foi maior (${A.vision} contra ${B.vision})`,tip:'Invista em visão: o suporte e o jungler precisam colocar e limpar sentinelas antes dos objetivos.'});
  const mp=Array.isArray(rep.players)?rep.players[me]:null,worst=Array.isArray(mp)?mp.reduce((a,p)=>p&&num(p.deaths)!=null&&(!a||p.deaths>a.deaths)?p:a,null):null;
  const avgD=Array.isArray(mp)&&mp.length?mp.reduce((n,p)=>n+(p&&p.deaths||0),0)/mp.length:0;
  if(worst&&worst.deaths>=6&&worst.deaths>=avgD*1.6)facts.push({k:'deaths',w:worst.deaths/4,good:false,text:`${worst.name} morreu ${worst.deaths} vezes`,tip:'Evite lutas sem vantagem e posicione-se melhor com quem morreu muito; a comissão técnica pode treinar posicionamento.'});
  const bad=facts.filter(f=>!f.good).sort((a,b)=>b.w-a.w),good=facts.filter(f=>f.good).sort((a,b)=>b.w-a.w);
  const prob=num(r.prob);
  const out={win,title:win?'O que decidiu a partida':'Por que perdi?',lines:[],tip:'',note:'Leitura calculada com os números desta partida simulada; mostra onde houve diferença, não é certeza de causa.'};
  if(!win){
   for(const f of bad.slice(0,3))out.lines.push(f.text.charAt(0).toUpperCase()+f.text.slice(1)+'.');
   if(!out.lines.length)out.lines.push(Math.abs(r.kills-r.enemy)<=3?'O placar ficou parelho e os números não mostram uma diferença clara: foi uma derrota por pouca margem.':'Os números principais não apontam uma causa única.');
   if(prob!=null)out.lines.push(prob>=70?`Antes da partida a estimativa dava ${prob}% de vitória ao seu time: foi um resultado abaixo do esperado (estimativa grosseira).`:prob<=30?`Antes da partida a estimativa dava só ${prob}% de vitória ao seu time: o adversário era favorito (estimativa grosseira).`:`Antes da partida a estimativa não apontava um favorito claro (${prob}%, estimativa grosseira: não calibrada contra o motor).`);
   out.tip=bad.length?bad[0].tip:'Confira o draft e a tática: com números tão próximos, pequenos ajustes decidem.';
  }else{
   for(const f of good.slice(0,3))out.lines.push(f.text.charAt(0).toUpperCase()+f.text.slice(1)+'.');
   if(!out.lines.length)out.lines.push('Vitória sem uma diferença grande nos números: o jogo foi decidido por pouca margem.');
   if(prob!=null)out.lines.push(`A estimativa antes da partida era de ${prob}% para o seu time (estimativa grosseira).`);
  }
  return out;
 }
 g.NexusWhy={explain};
})(typeof window!=='undefined'?window:globalThis);
