/* Save format version (plan 100 / 1.1). The save carries v (today 1). This module only CLASSIFIES a parsed save, it never rewrites one:
   ok      v === CURRENT and the minimum shape is there
   legacy  no v but the whole shape of a v1 save: accepted as v1 (old exports)
   future  v greater than CURRENT: written by a newer game; never imported, never overwritten (the caller keeps a copy and says so)
   invalid anything else, with the reason in plain Portuguese. Field-level migrations stay in migrateCareer & co (idempotent, tolerate corruption). */
(function(g){
 'use strict';
 const CURRENT=2;// v2: careers saved by an older game are DISCARDED, not migrated (owner decision 2026-12-10); a tampered or invalid save still goes through sanitize/backup
 const OLD_MESSAGE='Esta atualização reinicia as carreiras salvas.';
 function shape(x,T){if(!x||typeof x!=='object'||Array.isArray(x))return 'o arquivo não é um save do DOM';
  if(!x.team||(T&&!T[x.team]))return 'o clube do save não existe nesta versão dos dados';
  if(!Array.isArray(x.roster))return 'faltam os jogadores do elenco';if(!Array.isArray(x.cards))return 'falta a coleção de cartas';
  if(!x.lineup||typeof x.lineup!=='object')return 'falta a escalação';if(!x.edits||typeof x.edits!=='object')return 'faltam as edições de atributos';if(!x.roles||typeof x.roles!=='object')return 'faltam as posições';return ''}
 function check(x,T){
  if(x&&typeof x==='object'&&!Array.isArray(x)&&x.v!==undefined&&x.v!==null){
   if(typeof x.v!=='number'||!Number.isFinite(x.v)||x.v<1||Math.floor(x.v)!==x.v)return {status:'invalid',v:null,message:'Save inválido: a versão do formato é desconhecida.'};
   if(x.v>CURRENT)return {status:'future',v:x.v,message:'Este save é de uma versão mais nova do jogo (formato '+x.v+'). Atualize a página para abri-lo; nada foi alterado. Se você começar uma nova carreira, uma cópia deste save fica guardada.'}}
  const why=shape(x,T);if(why)return {status:'invalid',v:x&&x.v||null,message:'Save inválido: '+why+'.'};
  return x.v===CURRENT?{status:'ok',v:CURRENT,message:''}:{status:'old',v:Number.isFinite(x.v)?x.v:null,message:'Este arquivo é de uma versão anterior do jogo e não pode ser aberto. '+OLD_MESSAGE};
 }
 /* Lote S (MSG-137, audit P0-1/P0-2): TYPE validation of a save that passed check(). Pure and idempotent; returns {save, changes:[plain Portuguese]}.
    Numbers become finite and bounded, ids that do not exist are dropped, shapes are forced. Nothing is invented: a bad value goes back to a neutral default
    and is reported. ctx.P is the player table (ids); without it, id existence is not checked. */
 const MAXDAY=20000,isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function sanitize(x,ctx){
  const P=ctx&&ctx.P,changes=[];const note=m=>{if(changes.length<40&&!changes.includes(m))changes.push(m)};
  const s=x;
  const int=(key,lo,hi,def,label)=>{const v=s[key];const n=typeof v==='number'?v:NaN;if(!Number.isFinite(n)){if(own(s,key)||key==='day'){s[key]=def;note(label+': valor inválido trocado por '+def)}return}
   const t=Math.min(hi,Math.max(lo,Math.trunc(n)));if(t!==v){s[key]=t;note(label+': valor fora do limite ajustado')}};
  int('day',1,MAXDAY,1,'dia');int('wins',0,100000,0,'vitórias');int('losses',0,100000,0,'derrotas');int('cardWins',0,100000,0,'vitórias de cartas');int('cardLosses',0,100000,0,'derrotas de cartas');
  int('coins',0,1e9,0,'moedas');int('money',-1e12,1e12,0,'dinheiro');
  if(typeof s.team!=='string')s.team=String(s.team);
  // roster: strings that exist in P, no duplicates
  const seen=new Set(),gone=[],before=s.roster.length;
  s.roster=s.roster.filter(id=>{if(typeof id!=='string')return false;if(P&&!own(P,id)){if(id.length<=60&&!gone.includes(id))gone.push(id);return false}return !seen.has(id)&&seen.add(id)});
  // a player that is no longer in the data (id changed, left the base) is SEPARATED, not erased: s.missing keeps the id so it can be recovered; the original save is also copied by the caller
  if(gone.length){const prev=Array.isArray(s.missing)?s.missing.filter(v=>typeof v==='string'):[];s.missing=[...new Set([...prev,...gone])].slice(-50);note('elenco: '+gone.length+' jogador(es) não existe(m) mais nesta versão dos dados e ficou(aram) separado(s): '+gone.slice(0,3).map(v=>v.replace(/[<>&"']/g,'')).join(', '))}
  else if(s.roster.length!==before)note('elenco: entradas repetidas ou inválidas removidas');
  if(own(s,'missing')&&!Array.isArray(s.missing))delete s.missing;
  for(const r of Object.keys(s.lineup)){const id=s.lineup[r];if(typeof id!=='string'||(P&&!own(P,id))){delete s.lineup[r];note('escalação: vaga sem jogador válido esvaziada')}}
  if(Array.isArray(s.lineup)){s.lineup={};note('escalação: formato inválido')}
  // attribute edits: only existing players, only finite numbers
  for(const id of Object.keys(s.edits)){const e=s.edits[id];if((P&&!own(P,id))||!isObj(e)){delete s.edits[id];note('edições: jogador inexistente ou formato inválido removido');continue}
   for(const k of Object.keys(e))if(typeof e[k]!=='number'||!Number.isFinite(e[k])){delete e[k];note('edições: atributo inválido removido')}}
  if(!isObj(s.roles))s.roles={};else for(const id of Object.keys(s.roles))if(typeof s.roles[id]!=='string')delete s.roles[id];
  // cards: objects only; rating always a finite number
  s.cards=s.cards.filter(k=>isObj(k));for(const k of s.cards)if(typeof k.rating!=='number'||!Number.isFinite(k.rating)){k.rating=0;note('cartas: nota inválida zerada')}
  // staff: weekly must be a finite non-negative number (a negative one used to GIVE money, a missing one made money NaN)
  const hired=isObj(s.staff)&&isObj(s.staff.hired)?s.staff.hired:null;
  if(hired)for(const r of Object.keys(hired)){const m=hired[r];if(!isObj(m)){delete hired[r];continue}
   if(typeof m.weekly!=='number'||!Number.isFinite(m.weekly)||m.weekly<0){m.weekly=0;note('comissão: salário inválido zerado')}else if(m.weekly>1e8){m.weekly=1e8;note('comissão: salário fora do limite ajustado')}
   if(m.until!==undefined&&(typeof m.until!=='number'||!Number.isFinite(m.until)))delete m.until}
  // sponsors and contracts: numeric fields finite
  const fix=(o,keys,where)=>{if(!isObj(o))return;for(const k of keys)if(own(o,k)&&(typeof o[k]!=='number'||!Number.isFinite(o[k]))){o[k]=0;note(where+': número inválido zerado')}};
  if(isObj(s.sponsors)){for(const l of ['active','offers'])if(Array.isArray(s.sponsors[l])){s.sponsors[l]=s.sponsors[l].filter(isObj);for(const d of s.sponsors[l])fix(d,['days','expires','until','weekly','win','bonus','signed'],'patrocínio')}else if(own(s.sponsors,l)){s.sponsors[l]=[];note('patrocínio: lista inválida')}}
  if(isObj(s.career)&&isObj(s.career.contracts))for(const id of Object.keys(s.career.contracts)){const k=s.career.contracts[id];if(!isObj(k)||(P&&!own(P,id))){delete s.career.contracts[id];note('contratos: entrada inválida removida');continue}fix(k,['until','weekly','signed'],'contrato')}
  for(const k of ['history','fixtures','log','bans','used'])if(own(s,k)&&!Array.isArray(s[k])){s[k]=[];note('lista inválida reiniciada: '+k)}
  return {save:s,changes};
 }
 g.NexusSaveVersion={CURRENT,OLD_MESSAGE,check,sanitize};
})(typeof window!=='undefined'?window:globalThis);
