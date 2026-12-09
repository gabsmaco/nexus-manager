/* NEXUS — trainer nickname rules (login, owner order 2026-12-09). Pure logic, no DOM, no network.
   3 to 16 characters; letters (accents allowed), digits, single spaces and . _ - only; no offensive terms.
   key() is what uniqueness is checked on: accents, case, spaces/dots/dashes and common look-alike digits are
   folded, so "Coach  Mazu", "coach.mazu" and "C0ach_Mazu" are the same nickname. */
(function(root){
 'use strict';
 const MIN=3,MAX=16;
 // Short list of terms (pt-BR and en). Terms of 5+ letters match anywhere in a word; shorter ones only as a whole word, so
 // "Computador" and "Fagner" stay valid. Look-alike digits are folded; it is a first filter, reports are the second.
 const BLOCKED=['puta','porra','caralho','cacete','buceta','viado','veado','cuzao','foder','fodase','merda','arrombado','otario','retardado','mongol','macaco','nazi','hitler','nigger','nigga','faggot','retard','estupr','pedofil','kkk','cunt','whore','slut','fuck','shit','bitch','pussy','admin','moderador','suporte','riot'];
 const LOOK={'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','@':'a','$':'s'};
 const fold=s=>String(s||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase();
 const clean=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
 function key(name){return fold(clean(name)).replace(/[ ._-]+/g,'').replace(/[013457@$]/g,c=>LOOK[c])}
 function validate(name){
  const n=clean(name);
  if(n.length<MIN)return {ok:false,msg:'Use pelo menos '+MIN+' caracteres.'};
  if(n.length>MAX)return {ok:false,msg:'Use no máximo '+MAX+' caracteres.'};
  if(!/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(n))return {ok:false,msg:'Use só letras, números, espaço, ponto, traço e sublinhado.'};
  if(!/\p{L}/u.test(n))return {ok:false,msg:'Inclua pelo menos uma letra.'};
  const k=key(n),words=fold(n).split(/[ ._-]+/).map(w=>w.replace(/[013457@$]/g,c=>LOOK[c]));
  if(BLOCKED.some(w=>k===w||(w.length>=5?words.some(x=>x.includes(w)):words.includes(w))))return {ok:false,msg:'Esse apelido não é permitido. Tente outro.'};
  return {ok:true,name:n,key:k};
 }
 const api={validate,key,clean,MIN,MAX};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NexusNickname=api;
})(typeof window!=='undefined'?window:globalThis);
