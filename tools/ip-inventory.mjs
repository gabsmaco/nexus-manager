// IP / provenance inventory of what the build publishes (CHATGPT-REVIEW 7367775701). Read-only, deterministic:
//   node tools/ip-inventory.mjs [--write]   → docs/business/IP-INVENTORY.md
// It counts assets by category from the build manifest and the data files and lists every external host referenced by
// published code. It states provenance only where the repository documents it; everything else is "não documentada".
// Not legal advice.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('..',import.meta.url));
export function manifest(buildSrc){const m=buildSrc.match(/const names=(\[[^\]]*\])/);return m?JSON.parse(m[1]):[]}
export function hosts(files,read){const h={};for(const f of files.filter(f=>/\.(m?js|html|css)$/.test(f))){for(const m of String(read(f)).matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)){const k=m[1].toLowerCase();if(k==='www.w3.org')continue;(h[k]=h[k]||new Set()).add(f)}}return Object.fromEntries(Object.entries(h).sort().map(([k,v])=>[k,[...v].sort()]))}
function data(){const ctx=vm.createContext({window:{},console});for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(ROOT+f,'utf8'),ctx);return ctx.window.NEXUS_REAL}
export function render({names,hostMap,D,at}){
 const ext=names.filter(f=>/\.(js|css|html)$/.test(f)),photos=D.players.filter(p=>p.localPhotoPath).length,logos=D.teams.filter(t=>t.localLogoPath).length;
 const row=(a,q,o,s)=>`| ${a} | ${q} | ${o} | ${s} |`;
 return [`# Inventário de PI e proveniência (gerado em ${at})`,'',
 'Gerado por `node tools/ip-inventory.mjs --write` a partir do manifesto do build (`build.mjs`) e dos arquivos de dados. Não é parecer jurídico. "Não documentada" quer dizer que o repositório não registra a origem nem a licença: **não** quer dizer que seja indevida, mas exige verificação antes de qualquer distribuição.','',
 '| Ativo | Quantidade | Origem registrada | Situação |','|---|---|---|---|',
 row('Código do motor e da interface',`${ext.length} arquivos publicados`,'original deste repositório (histórico Git)','autoria do projeto'),
 row('Nomes de campeões',`${(D.champions||[]).length}`,'Riot Games (League of Legends)','PI da Riot em jogo: **conflita com a política oficial**'),
 row('Imagens de campeões','carregadas em tempo real','Riot Data Dragon (`champion-art.js`)','PI da Riot em jogo: **conflita**'),
 row('Modelos 3D e animações de campeões (DOM ANIMATION ENGINE)','cache local fora do Git (.cache/models), só na demo privada','LeagueModelsGLB (código GPL-3.0; modelos © Riot Games); Khada sem API e com engenharia reversa proibida','PI da Riot em jogo: **conflita**; uso privado; nunca no repositório, no dist/ nem na Vercel; build pública usa figuras originais'),
 row('Jogadores (nomes, times, histórico)',`${D.players.length}`,'Leaguepedia, CC BY-SA 3.0 (`DATA-CREDITS.md`)','texto da wiki licenciado; nomes de pessoas reais e marcas exigem avaliação'),
 row('Retratos de jogadores',`caminho previsto em ${photos} jogadores; 1.281 arquivos no pacote (SHA-256 fixado)`,'**não documentada por arquivo**','**verificar com o titular a origem do pacote "V12"** e a autorização de imagem'),
 row('Times e organizações',`${D.teams.length}`,'Leaguepedia, CC BY-SA 3.0','marcas de terceiros: uso nominativo a avaliar'),
 row('Escudos e logos de times',`${logos} com caminho local`,'**não documentada por arquivo**','marcas de terceiros: verificar origem e autorização'),
 row('Elencos, comissão, eventos e organizações','gerados pelos coletores','Leaguepedia, CC BY-SA 3.0, com atribuição','licenciado; manter atribuição'),
 row('Notas, potencial, finanças e peneiras','—','simulação própria, rotulada','original'),
 '','## Hosts externos referenciados pelo código publicado','',...Object.entries(hostMap).map(([h,f])=>`- \`${h}\`: ${f.length} arquivo(s) (${f.slice(0,4).join(', ')}${f.length>4?', …':''})`),
 '','## Fora do build (não distribuído)','- `referencias/` (cópia do TransferLoL) e `docs/design/referencias` (acervo local): consulta apenas, ignorados pelo Git.','- Playwright: só testes.','',
 '## Próximos passos (decisão do titular)','1. Confirmar a origem e a autorização do pacote de retratos e dos escudos.','2. Decidir, com orientação jurídica, sobre o acesso público à produção, que usa PI da Riot (ver `RIOT-PLAYBOOK.md`).','3. A build `--pi-neutro` é alternativa separada para demonstração externa; o jogo principal mantém escudos, retratos e identidade dos clubes (determinação do titular, 2026-12-04, CHATGPT-REVIEW 7401299142).','4. O plano de contato institucional com a Riot para licenciamento e parcerias (`RIOT-PLAYBOOK.md`) é mantido; só o titular o executa. Até haver autorização documentada, nenhum ativo com direitos pendentes é publicado ou usado publicamente, e o projeto não alega licença nem afiliação.','5. Escudos: o código exibe `logos/<time>.webp` automaticamente quando o arquivo existe; hoje nenhum arquivo de escudo está no repositório (fila: `escudos-acervo`).'].join('\n')+'\n';
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const names=manifest(readFileSync(ROOT+'build.mjs','utf8')).filter(f=>existsSync(ROOT+f));
 const out=render({names,hostMap:hosts(names,f=>readFileSync(ROOT+f,'utf8')),D:data(),at:new Date().toISOString().slice(0,10)});
 if(process.argv.includes('--write'))writeFileSync(ROOT+'docs/business/IP-INVENTORY.md',out);console.log(out);
}
