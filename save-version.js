/* Save format version (plan 100 / 1.1). The save carries v (today 1). This module only CLASSIFIES a parsed save, it never rewrites one:
   ok      v === CURRENT and the minimum shape is there
   legacy  no v but the whole shape of a v1 save: accepted as v1 (old exports)
   future  v greater than CURRENT: written by a newer game; never imported, never overwritten (the caller keeps a copy and says so)
   invalid anything else, with the reason in plain Portuguese. Field-level migrations stay in migrateCareer & co (idempotent, tolerate corruption). */
(function(g){
 'use strict';
 const CURRENT=1;
 function shape(x,T){if(!x||typeof x!=='object'||Array.isArray(x))return 'o arquivo não é um save do DOM';
  if(!x.team||(T&&!T[x.team]))return 'o clube do save não existe nesta versão dos dados';
  if(!Array.isArray(x.roster))return 'faltam os jogadores do elenco';if(!Array.isArray(x.cards))return 'falta a coleção de cartas';
  if(!x.lineup||typeof x.lineup!=='object')return 'falta a escalação';if(!x.edits||typeof x.edits!=='object')return 'faltam as edições de atributos';if(!x.roles||typeof x.roles!=='object')return 'faltam as posições';return ''}
 function check(x,T){
  if(x&&typeof x==='object'&&!Array.isArray(x)&&x.v!==undefined&&x.v!==null){
   if(typeof x.v!=='number'||!Number.isFinite(x.v)||x.v<1||Math.floor(x.v)!==x.v)return {status:'invalid',v:null,message:'Save inválido: a versão do formato é desconhecida.'};
   if(x.v>CURRENT)return {status:'future',v:x.v,message:'Este save é de uma versão mais nova do jogo (formato '+x.v+'). Atualize a página para abri-lo; nada foi alterado. Se você começar uma nova carreira, uma cópia deste save fica guardada.'}}
  const why=shape(x,T);if(why)return {status:'invalid',v:x&&x.v||null,message:'Save inválido: '+why+'.'};
  return x.v===CURRENT?{status:'ok',v:CURRENT,message:''}:{status:'legacy',v:CURRENT,message:''};
 }
 g.NexusSaveVersion={CURRENT,check};
})(typeof window!=='undefined'?window:globalThis);
