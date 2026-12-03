// Milestone notices to the owner's own chat (CHATGPT-REVIEW 7380117667). Claude is "auditor 2" ONLY for this: it reports
// facts already proven (commit, real tests/CI), never replaces the ChatGPT audit, never fabricates an owner request and
// never claims production readiness a gate does not grant. Composition is pure and validated; delivery is in session.mjs
// (only when the bridge runs with --notify), at most one consolidated notice per hour.
import {looksSecret,redact} from './channel-sync.mjs';
export const STATUS={implementado:'implementado e testado',candidato:'candidato a produção',aprovado:'aprovado para publicação',producao:'em produção (verificado)'};
const CI=['success','failure','pendente','n/a'];
export function compose(m={}){
 const f=k=>String(m[k]??'').replace(/[\u0000-\u001F\u007F]/g,' ').trim();
 const mod=f('modulo'),sha=f('sha').toLowerCase(),change=f('mudanca'),tests=f('testes'),ci=f('ci')||'n/a',status=f('status'),pend=f('pendencia');
 if(!/^[\w .\/-]{2,40}$/.test(mod))return {ok:false,reason:'módulo inválido'};
 if(!/^[0-9a-f]{7,40}$/.test(sha))return {ok:false,reason:'SHA inválido'};
 if(!change||change.length>300)return {ok:false,reason:'mudança ausente ou longa demais'};
 if(!tests||tests.length>160)return {ok:false,reason:'testes reais obrigatórios'};
 if(!CI.includes(ci))return {ok:false,reason:'CI inválida'};
 if(!STATUS[status])return {ok:false,reason:'status inválido'};
 // honesty gates: production only with a verified READY deploy of this SHA; candidate/approved need green CI
 if(status==='producao'&&!(m.deploy==='READY'&&m.deploySha&&String(m.deploySha).toLowerCase().startsWith(sha)))return {ok:false,reason:'produção exige deploy READY no mesmo SHA'};
 if((status==='candidato'||status==='aprovado')&&ci!=='success')return {ok:false,reason:status+' exige CI success'};
 if(status==='aprovado'&&m.humanApproval!==true)return {ok:false,reason:'aprovação humana obrigatória'};
 const all=[mod,change,tests,pend].join(' ');if(looksSecret(all))return {ok:false,reason:'conteúdo com aparência de segredo'};
 const line=redact(`• ${mod} @ ${sha.slice(0,7)}: ${change}. Testes: ${tests}. CI: ${ci}. Status: ${STATUS[status]}.${pend?' Pendência: '+pend+'.':''}`);
 return {ok:true,key:mod.toLowerCase()+'@'+sha.slice(0,12)+'#'+status,line};
}
// One consolidated notice per hour (or none): the lines of every pending milestone, newest last, capped in size.
export function digest(pending,lastAt,now,{everyMin=60,max=6}={}){
 if(!pending.length||now-lastAt<everyMin*60e3)return null;const use=pending.slice(-max);
 return {keys:pending.map(p=>p.key),text:`Atualização do projeto (aviso do Claude; não substitui a auditoria do ChatGPT):\n${use.map(p=>p.text).join('\n')}${pending.length>max?`\n(+${pending.length-max} anteriores)`:''}`};
}
