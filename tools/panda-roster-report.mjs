// Before/after report of rosters from the PandaScore audit. READ ONLY: it changes nothing in the game.
// "Before" = what the game has today; "after" = what applying PandaScore would do (add the missing, flag the extra, never remove).
// Reads .cache/panda/liga-audit.json (tools/panda-audit.mjs) and writes .cache/panda/relatorio-elencos.md (git-ignored).
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),IN=join(ROOT,'.cache','panda','liga-audit.json'),OUT=join(ROOT,'.cache','panda','relatorio-elencos.md');
if(!existsSync(IN)){console.log('Sem liga-audit.json: rode antes node tools/panda-audit.mjs');process.exit(1)}
const j=JSON.parse(readFileSync(IN,'utf8')),L=[`# Elencos: jogo x PandaScore (${j.at})`,'','Somente leitura. "Entra" = a PandaScore lista e o jogo não tem; "Revisar" = o jogo tem e a PandaScore não lista (pode ser reserva, saída ou apelido diferente; nada é removido).',''];
let tot={times:0,entra:0,revisar:0,fora:[]};
for(const [lg,lv] of Object.entries(j.leagues)){
 L.push(`## ${lg}`,'','| Time | Jogo hoje | PandaScore | Entra | Revisar |','|---|---|---|---|---|');
 for(const t of lv.teams||[]){
  if(!t.ours){tot.fora.push(lg+': '+t.panda);L.push(`| ${t.panda} | fora do catálogo | ${(t.players||[]).length} | — | — |`);continue}
  const miss=t.missingInGame||[],extra=t.extraInGame||[];tot.times++;tot.entra+=miss.length;tot.revisar+=extra.length;
  const nm=a=>a.map(x=>typeof x==='string'?x:(x.n||x.name||x.id||'?')).join(', ')||'—';
  L.push(`| ${t.ours} | ${(t.gamePlayers||[]).length} | ${(t.players||[]).length} | ${nm(miss)} | ${nm(extra)} |`)}
 L.push('')}
L.push('## Resumo','',`- Times no catálogo auditados: ${tot.times}`,`- Jogadores que entrariam: ${tot.entra}`,`- Jogadores para revisar: ${tot.revisar}`,`- Times fora do catálogo: ${tot.fora.join('; ')||'nenhum'}`,'','Nada foi aplicado. Aplicar exige ordem do titular, migração de save e teste (CLAUDE.md: IDs e saves existentes são preservados).');
writeFileSync(OUT,L.join('\n'));console.log('relatório:',OUT.replace(ROOT+'\\',''),'| entram',tot.entra,'| revisar',tot.revisar,'| fora',tot.fora.length);
