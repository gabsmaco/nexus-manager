// Remaining roster gaps per Tier 1 league (elenco-0-dados, CHATGPT-REVIEW 7399543277): for every collected registration
// page (tournament-players-data.js, Leaguepedia TournamentPlayers) the registered lineup is matched against the game
// catalogue with roster-snapshot.js. Report only: complete teams, positions still empty, and registered players absent
// from the catalogue (the next incremental collection). Nothing is inferred, filled in or written to the game data.
//   node tools/roster-gaps.mjs [--write]   -> docs/dev/ROSTER-GAPS.md
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
export function loadAll(){
 const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(join(ROOT,f),'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 // Leaguepedia profiles (incl. players added by sync_leaguepedia.py --new-player) join the catalogue as in the game
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','tournament-players-data.js','roster-snapshot.js'])vm.runInContext(readFileSync(join(ROOT,f),'utf8'),c);
 const w=c.window;return {lp:w.NEXUS_LEAGUEPEDIA,players:w.NEXUS_REAL.players,data:w.NEXUS_TOURNAMENT_PLAYERS||Object.values(w).find(v=>v&&v.pages&&v.attempted),S:w.NexusRosterSnapshot};
}
// collection status of a missing registration, from the Leaguepedia snapshot only (never inferred)
export function status(lp,page){const p=(lp?.profiles||[]).find(x=>x.OverviewPage===page);if(p)return ['1','true','yes'].includes(String(p.IsRetired).toLowerCase())?'aposentado na Leaguepedia hoje (fica fora do catálogo ativo)':'perfil coletado';return (lp?.attempted||[]).includes(page)?'sem página com esse título exato':'ainda não coletado'}
export function gaps({players,data,S,lp}){
 const out=[];
 for(const page of Object.keys(data.pages||{}).sort()){const r=S.fromRegistrations(players,data,page);if(r.error){out.push({page,error:r.error});continue}
  const teams=Object.entries(r.teams).map(([team,t])=>({team,gaps:t.gaps})).sort((a,b)=>a.team.localeCompare(b.team));
  out.push({page,league:page.split('/')[0],collected:r.collected,url:r.url||null,teams:teams.length,complete:r.complete,incomplete:teams.filter(t=>t.gaps.length),missing:r.missing.map(m=>({...m,status:status(lp,m.player)}))})}
 return out;
}
export function report(g,day){
 const tot=g.reduce((a,x)=>({teams:a.teams+(x.teams||0),complete:a.complete+(x.complete||0),missing:a.missing+(x.missing?.length||0)}),{teams:0,complete:0,missing:0});
 const L=[`# Vagas de elenco restantes por liga (Tier 1)`,'',`Gerado por \`node tools/roster-gaps.mjs --write\` em ${day}. Fonte: Leaguepedia, TournamentPlayers (CC BY-SA 3.0), páginas abaixo, cruzadas com o catálogo do jogo por \`roster-snapshot.js\`. **Snapshot histórico de inscrição, não é elenco 2027.** Nada foi inferido: posição sem jogador do catálogo fica vazia e o jogador inscrito ausente é listado para a próxima coleta.`,'',
  `**Total:** ${tot.complete}/${tot.teams} times completos com jogadores do catálogo · ${tot.missing} inscrições de jogadores ausentes do catálogo.`,'','| liga | página | coletado | times | completos | incompletos |','|---|---|---|---|---|---|'];
 for(const x of g)L.push(x.error?`| ${x.page} | — | — | — | — | ${x.error} |`:`| ${x.league} | ${x.page} | ${x.collected} | ${x.teams} | ${x.complete} | ${x.incomplete.length} |`);
 for(const x of g.filter(x=>!x.error&&(x.incomplete.length||x.missing.length))){L.push('',`## ${x.page}`);
  for(const t of x.incomplete)L.push(`- **${t.team}**: posições vazias ${t.gaps.join(', ')}`);
  if(x.missing.length)L.push('- Inscritos ausentes do catálogo: '+x.missing.map(m=>`${m.player} (${m.team}, ${m.role}; ${m.status})`).join('; '))}
 L.push('','## Próximo passo','Coletar os jogadores ausentes pela página de cada um na Leaguepedia (lote ≤ 5, 12 s), com idade só de `birthdate`; nenhum dado estimado. Times inscritos que não existem no catálogo ficam fora do snapshot até serem importados.');
 return L.join('\n')+'\n';
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const g=gaps(loadAll()),md=report(g,new Date().toISOString().slice(0,10));
 if(process.argv.includes('--write')){writeFileSync(join(ROOT,'docs','dev','ROSTER-GAPS.md'),md);console.log('docs/dev/ROSTER-GAPS.md gravado')}else console.log(md);
}
