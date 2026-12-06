/* DOM Battle Gate — pré-partida (MUSE-DELIVERY-01 / DOM-FOCUS-01 / BATTLE-ONLY-01).
   Gate de cobertura entre o draft final e o Battle Engine 2.0 (contrato do ChatGPT em
   battle-contract.js + provider COL em battle-col-provider.js, branch
   chatgpt/battle-engine-contract-20261206, HEAD cef73b8 — arquivos copiados sem alteração).

   O que o gate faz, e só isso:
   - valida o draft final com DomBattleContract.prepare() (roster completo, slots, picks únicos);
   - confere a cobertura de cada campeão no mapping LoL -> COL (DomColMapping, tabela injetada
     pelo host/servidor; o cliente NÃO traz mapping nem o executor COL);
   - campeão sem kit/mapping NUNCA é substituído silenciosamente: o gate devolve fallback
     explícito ANTES da partida ("campeão X sem kit funcional: esta partida usa o motor legado
     identificado") e a partida segue no motor legado de sempre;
   - com cobertura total, registra no trace 'col-ready': o caminho COL existe, mas a execução
     é assíncrona/externa (o upstream leva ~80 s/partida; rodar síncrono na UI é inviável).
     O gate NÃO executa partida nenhuma e NÃO produz resultado: o resultado único continua
     sendo o do motor legado, gravado pelo fluxo de save/transação existente.
   - nunca lança e nunca bloqueia o fluxo legado: draft incompleto/inválido vira 'refused'
     no trace e quem fala com o jogador é o erro que o próprio motor legado já produz.

   Trace: usa o session-trace existente (NexusTrace), ação 'battle-gate', outcome com reason
   de enum fixo (legacy-fallback | col-ready | col-unavailable | invalid-draft). Nenhum texto
   livre, nome de jogador ou save é registrado; playerId do contrato é sintético (lado:função). */
(function(g){
 'use strict';
 const ROLES=['top','jungle','mid','adc','sup'];
 const freeze=x=>Object.freeze(x);

 // Mapping LoL -> COL: o host pode injetar window.DomColMapping como objeto {championId: engineId}
 // ou função (championId, role) -> engineId. Sem injeção, nenhum campeão tem cobertura no cliente
 // (o registry do COL usa campeões próprios; o kit LoL é 0/173 hoje — ver cobertura-battle-2026-12-06).
 function mapping(championId,role){
  try{
   const m=g.DomColMapping;
   if(typeof m==='function'){const v=m(championId,role);return typeof v==='string'&&v?v:null}
   if(m&&typeof m==='object'){const v=m[championId];return typeof v==='string'&&v?v:null}
  }catch(e){}
  return null;
 }
 function championName(id,E){
  try{const c=E&&E.D&&Array.isArray(E.D.champions)?E.D.champions.find(x=>x.key===id):null;
   return c&&c.name?c.name:id}catch(e){return id}
 }
 // Campeão-assinatura de um jogador numa função: mesma preferência do draft do motor legado
 // (pool do jogador por nome, desempate por engage) — determinístico, sem RNG.
 function signatureChampion(player,champions,role,taken){
  if(!player||!Array.isArray(champions))return null;
  const pool=new Map((player.pool||[]).map(x=>[x[0],x[1]]));
  const opts=champions.filter(c=>c&&Array.isArray(c.roles)&&c.roles.includes(role)&&!(taken&&taken.has(c.key)));
  opts.sort((a,b)=>((pool.get(b.name)||0)-(pool.get(a.name)||0))+((b.traits&&b.traits.engage||0)-(a.traits&&a.traits.engage||0))*.05);
  return opts.length?opts[0].key:null;
 }
 function trace(page,result,reason){
  try{
   const tr=g.NexusTrace;if(!tr||typeof tr.begin!=='function')return;
   const tok=tr.begin('battle-gate',page||'match');
   if(tok)tr.confirmOutcome(tok,result,reason);
  }catch(e){}
 }
 /* check({mode,page,matchId,seed,roster,blueTactic,redTactic,partial,E})
    roster: [{side:'blue'|'red',role,playerId,championId,overall}]
    partial=true (UT cardplay): valida só o elenco próprio (5 slots blue) — o cardplay legado
    não tem draft inimigo, então mesmo com cobertura total o desfecho é legacy-fallback com
    reason 'col-unavailable' (sem executor COL na UI), nunca 'col-ready'. */
 function check(input){
  const base={status:'refused',code:'INVALID_MATCH',unsupported:freeze([]),mapped:freeze([]),message:null};
  try{
   const C=g.DomBattleContract;
   const roster=Array.isArray(input&&input.roster)?input.roster:[];
   const partial=!!(input&&input.partial);
   if(!partial){
    if(!C||typeof C.prepare!=='function')return freeze({...base,code:'CONTRACT_MISSING'});
    try{
     C.prepare({matchId:(input&&input.matchId)||'gate',mode:(input&&input.mode)||'career',
      seed:Number.isInteger(input&&input.seed)?input.seed:1,roster,
      blueTactic:(input&&input.blueTactic)||'balanced',redTactic:(input&&input.redTactic)||'balanced'});
    }catch(e){trace(input&&input.page,'refused','invalid-draft');
     return freeze({...base,code:String(e&&e.message||'INVALID')})}
   }else{
    const mine=roster.filter(p=>p&&p.side==='blue');
    const ok=mine.length===5&&ROLES.every(r=>mine.filter(p=>p.role===r).length===1)
     &&new Set(mine.map(p=>p.championId)).size===5
     &&mine.every(p=>typeof p.championId==='string'&&p.championId&&typeof p.overall==='number'&&Number.isFinite(p.overall)&&p.overall>=0&&p.overall<=100);
    if(!ok){trace(input&&input.page,'refused','invalid-draft');return freeze({...base,code:'INVALID_ROSTER'})}
   }
   const mapped=[],unsupported=[];
   for(const p of roster){
    const m=mapping(p.championId,p.role);
    if(m)mapped.push(freeze({slot:p.side+':'+p.role,championId:p.championId,engineChampionId:m}));
    else unsupported.push(p.championId);
   }
   if(mapped.length&&new Set(mapped.map(x=>x.engineChampionId)).size!==mapped.length){
    trace(input&&input.page,'refused','invalid-draft');
    return freeze({...base,code:'AMBIGUOUS_MAPPING',unsupported:freeze(unsupported),mapped:freeze(mapped)})}
   if(unsupported.length){
    trace(input&&input.page,'ok','legacy-fallback');
    const names=unsupported.map(id=>championName(id,input&&input.E));
    const shown=names.slice(0,4).join(', ')+(names.length>4?' e outros '+(names.length-4):'');
    return freeze({status:'legacy-fallback',code:'UNSUPPORTED_CHAMPION',unsupported:freeze(unsupported),mapped:freeze(mapped),
     message:shown+' sem kit funcional no motor novo: esta partida usa o motor legado identificado.'});
   }
   if(partial){
    trace(input&&input.page,'ok','col-unavailable');
    return freeze({status:'legacy-fallback',code:'COL_UNAVAILABLE',unsupported:freeze([]),mapped:freeze(mapped),
     message:'Elenco com cobertura no motor novo, mas sem executor COL nesta tela: esta partida usa o motor legado identificado.'});
   }
   trace(input&&input.page,'ok','col-ready');
   return freeze({status:'col-ready',code:'COL_READY',unsupported:freeze([]),mapped:freeze(mapped),message:null});
  }catch(e){
   return freeze({...base,code:'GATE_ERROR'});
  }
 }
 // Exibe o fallback ANTES da partida (toast global, se existir). 'col-ready' e 'refused' não
 // geram toast: o primeiro é só registro; o segundo deixa o erro do motor legado falar.
 // O toast é 1x por conjunto de campeões sem cobertura (a simulação longa delegada joga várias
 // partidas com o mesmo draft; o trace continua registrando TODOS os gates, sem exceção).
 const announced=new Set();
 function announce(result){
  try{
   if(result&&result.status==='legacy-fallback'&&result.message&&typeof g.toast==='function'){
    const sig=result.code==='UNSUPPORTED_CHAMPION'?[...result.unsupported].sort().join(','):result.code;
    if(!announced.has(sig)){announced.add(sig);g.toast(result.message)}
   }
  }catch(e){}
  return result;
 }
 g.DomBattleGate=freeze({ROLES:freeze(ROLES.slice()),mapping,signatureChampion,check,announce});
})(typeof window!=='undefined'?window:globalThis);
