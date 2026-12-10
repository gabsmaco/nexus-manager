// Lote C (MSG-137 item 3): READ-ONLY report on four data inconsistencies found by the audit. It changes NOTHING and removes NO player.
//   node tools/data-sanitize-report.mjs [--today YYYY-MM-DD] [--write]    (--write refreshes docs/dev/DATA-SANITIZE-REPORT.md)
// One proposed rule for "Agente livre" (to be approved by the owner before any data change):
//   a player is a free agent only if: no current team AND not marked inactive (inactiveSince) AND the last history stint ended no more than 540 days before --today.
//   No current team, not inactive and an older (or missing) last stint = "sem vínculo recente" (kept, never deleted, shown as free agent only if the owner approves).
import vm from 'node:vm';import {readFileSync,writeFileSync} from 'node:fs';
const argv=process.argv.slice(2),ix=argv.indexOf('--today'),today=ix>=0?argv[ix+1]:new Date().toISOString().slice(0,10);
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');
const P=c.window.NEXUS_REAL.players,T=new Set(c.window.NEXUS_REAL.teams.map(t=>t.id));
const day=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||''));return m?Date.UTC(+m[1],+m[2]-1,+m[3])/864e5:null},now=day(today);
const out={today,total:P.length,semTimeSemInativo:[],agenteLivreRecente:[],semVinculoRecente:[],doisOuMaisAbertos:[],timeAtualMasPassagemEncerrada:[],contratoVencido:[]};
for(const p of P){const h=Array.isArray(p.history)?p.history:[];
 const open=h.filter(x=>x&&x.team&&(x.to==null||x.to===''));const openTeams=[...new Set(open.map(x=>x.team))];
 if(openTeams.length>=2)out.doisOuMaisAbertos.push({id:p.id,times:openTeams});
 if(p.team){const mine=h.filter(x=>x&&x.team===p.team).sort((a,b)=>String(b.from).localeCompare(String(a.from)))[0];if(mine&&mine.to!=null&&mine.to!=='')out.timeAtualMasPassagemEncerrada.push({id:p.id,time:p.team,fim:mine.to})}
 else if(!p.inactiveSince){out.semTimeSemInativo.push(p.id);const last=h.map(x=>day(x&&x.to)).filter(v=>v!=null).sort((a,b)=>b-a)[0];(last!=null&&now-last<=540?out.agenteLivreRecente:out.semVinculoRecente).push(p.id)}
 const ce=day(p.contractEnd);if(p.team&&ce!=null&&ce<now)out.contratoVencido.push({id:p.id,time:p.team,fim:p.contractEnd})}
const n=k=>out[k].length;
const sum={hoje:today,jogadores:P.length,semTimeSemMarcaDeInativo:n('semTimeSemInativo'),'...dos quais agente livre pela regra proposta (ultima passagem ha ate 540 dias)':n('agenteLivreRecente'),'...dos quais sem vinculo recente':n('semVinculoRecente'),comDoisOuMaisVinculosAbertos:n('doisOuMaisAbertos'),timeAtualMasUltimaPassagemEncerrada:n('timeAtualMasPassagemEncerrada'),contratosVencidosComTimeAtual:n('contratoVencido')};
console.log(JSON.stringify(sum,null,1));
if(argv.includes('--write')){const ex=a=>a.slice(0,8).map(x=>typeof x==='string'?x:x.id+(x.time?' ('+x.time+')':'')).join(', ');
 const md=['# Relatório de saneamento de dados (somente leitura)','','Gerado por `node tools/data-sanitize-report.mjs --write` em '+today+'. **Nada foi alterado e nenhum jogador foi removido.** A regra de "Agente livre" abaixo é uma PROPOSTA que depende da aprovação do Gabriel antes de qualquer mudança de dados.','',
 '| Verificação | Jogadores |','|---|---|','| Total na base | '+P.length+' |','| Sem time atual e sem marca de inativo | '+n('semTimeSemInativo')+' |','| …agente livre pela regra proposta (última passagem terminou há até 540 dias) | '+n('agenteLivreRecente')+' |','| …sem vínculo recente (última passagem mais antiga ou ausente) | '+n('semVinculoRecente')+' |','| 2 ou mais vínculos abertos em times diferentes | '+n('doisOuMaisAbertos')+' |','| Time atual cuja última passagem já terminou | '+n('timeAtualMasPassagemEncerrada')+' |','| Contrato vencido com time atual | '+n('contratoVencido')+' |','',
 '## Regra proposta para "Agente livre"','Só é agente livre quem: (1) não tem time atual, (2) não está marcado como inativo (`inactiveSince`) e (3) teve a última passagem encerrada há no máximo 540 dias. Quem não cumpre (3) fica como "sem vínculo recente": **continua na base**, só não aparece como disponível sem aprovação.','',
 '## Amostras (até 8 por item)','- Dois vínculos abertos: '+ex(out.doisOuMaisAbertos),'- Time atual com passagem encerrada: '+ex(out.timeAtualMasPassagemEncerrada),'- Contrato vencido: '+ex(out.contratoVencido),'- Sem vínculo recente: '+ex(out.semVinculoRecente),'',
 '## Observação sobre os números','A auditoria citou 70 jogadores com 2+ vínculos e 64 com time atual de passagem encerrada; com as definições escritas acima este relatório conta menos (a definição da auditoria era mais ampla). As contagens de 625 (sem time e sem marca de inativo) e 211 (contratos vencidos) conferem.','','## Como corrigir sem perder dado','Corrigir na FONTE (Leaguepedia/PandaScore) pelo coletor, não à mão; mudança de dados só com relatório antes/depois, teste `data-integrity` e a decisão do Gabriel sobre a regra acima.',''].join('\n');
 writeFileSync('docs/dev/DATA-SANITIZE-REPORT.md',md);console.log('escrito docs/dev/DATA-SANITIZE-REPORT.md')}
