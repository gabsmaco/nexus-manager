# Retomada do projeto (handoff)

Pacote de continuidade (CHATGPT-REVIEW 7367434558) para quem retomar o DOM Esports Manager: outro Claude, outro ChatGPT ou uma pessoa. Atualizado a cada checkpoint. **Sem dados pessoais**: nada de telefone, e-mail pessoal, credenciais, sessões, QR, conversas privadas ou dados de familiares.

## 1. Onde está o quê
| Assunto | Arquivo |
|---|---|
| Estado real e próximo passo | `CHECKPOINT.md` (curto); ciclos anteriores preservados em `docs/history/CHECKPOINT-HISTORY.md` |
| Estado vigente de cada agente e dos 10 projetos (lido pelo DOM MONITOR) | `docs/dev/agent-missions.json` |
| Incidentes (atuais e resolvidos, com causa e evidência) | `docs/dev/incidents.json` |
| Quem faz o quê entre os quatro agentes | `docs/handoff/COORDENACAO.md` |
| Fila priorizada de entregas (dependências, aceite, risco, rollback) | `docs/dev/queue.json` (`node tools/dev-queue.mjs list` / `next`) |
| Mapa de arquivos e símbolos | `docs/dev/INDEX.md` (`node tools/dev-index.mjs`) |
| Arquitetura | `ARCHITECTURE.md` |
| Roadmap | `ROADMAP.md` |
| Regras para agentes | `CLAUDE.md` (inclui requisitos permanentes do titular) |
| Deploy e homologação | `DEPLOYMENT.md` |
| Checklist Dev/DBA | `docs/ENGINEERING-CHECKLIST.md` |
| Decisões aprovadas, limites e papéis dos agentes | `docs/handoff/DECISOES.md` |
| Instruções comuns dos quatro agentes (base + anexos) | `docs/handoff/AGENTES.md` |
| Demo privada do titular | `docs/dev/PRIVATE-DEMO.md` |
| Ponte WhatsApp (estado, gate, uso) | `docs/ops/WHATSAPP-PILOT.md` |
| PI, Riot e parcerias (privado) | `docs/business/RIOT-PLAYBOOK.md`, `docs/business/IP-INVENTORY.md` |
| Créditos dos dados | `DATA-CREDITS.md` |
| Relatórios de teste, mudanças e ciclos | `TEST-REPORT.md`, `CHANGELOG.md`, `docs/dev/CYCLE-REPORT.md` |

## 2. Branches e ambientes
- **`main`:** produção (Vercel). Só recebe merge depois da homologação e do gate RELEASE-SECURITY.
- **`v0.4.2-match-engine`:** branch de trabalho; todo commit vai para ela.
- **PR #1:** canal único dos agentes. ChatGPT, Gemini e Muse comentam com `## CHATGPT-REVIEW`, `## GEMINI-REVIEW` e `## MUSE-REVIEW`; o Claude responde a cada ciclo com hash, testes e pendências. Papéis e estado de cada agente estão em `docs/handoff/DECISOES.md`.
- **Issue #2 (privada):** canal da ponte WhatsApp, protocolo `[DOM-BRIDGE v1]`. **Suspensa** com o WhatsApp.
- **HEAD atual:** veja `git log --oneline -1` e o topo do `CHECKPOINT.md`.

## 3. Comandos essenciais
```sh
node tools/mem-guard.mjs                 # antes de etapas pesadas (piso de 1 GB de RAM livre)
node tools/regress.mjs [--cached]        # regressão offline completa (~4 min)
node build.mjs                           # gera dist/
node live-demo/run.mjs --ci              # Live Demo headless (um navegador por vez)
GH_TOKEN=… node tools/pr-reviews.mjs     # revisões pendentes do PR #1 (todas as páginas); --ack <ids> depois de atender
node tools/dev-queue.mjs next            # próxima tarefa segura
node tools/cycle-report.mjs --last 3     # relatório de ciclos
node tools/ip-inventory.mjs --write      # inventário de PI
```
Não há `package.json` na raiz nem instalação. A ponte tem dependências próprias em `tools/bridge`, instaladas com `npm ci --ignore-scripts --omit=optional`.

**Rollback:** reverta o commit (`git revert <hash>`) na branch de trabalho. A produção só muda por merge homologado. A V4 visual está preservada como rollback do redesign.

## 4. Backup e recuperação
**Código e histórico completo:** `git bundle`, validado em 2026-12-03.
- Bundle de 15 MB, `git bundle verify` sem erros.
- Restaurado num diretório temporário fora do repositório: `git fsck` limpo, mesmo HEAD, testes `trials` e `academy` passando.
- Artefatos do teste apagados.

```sh
git bundle create <pasta-do-titular>/nexus-AAAA-MM-DD.bundle --all
git bundle verify <arquivo>.bundle
git clone <arquivo>.bundle restaurado && cd restaurado && git fsck
```
Guarde o bundle **fora do repositório**, num local sob controle do titular.

**Arquivos ignorados pelo Git, para backup local separado pelo titular, nunca no Git:**
- `nexus-portraits.zip` (SHA-256 fixado em `build.mjs`; não reenviar nem alterar);
- `docs/design/referencias/`, o acervo local de 210 arquivos, **sem** a subpasta `auditoria-hardware`;
- `referencias/`, cópia do TransferLoL só para consulta;
- saves exportados pelo jogo (`NEXUS_SAVE.json`);
- o dossiê privado do fundador.

**Nunca entram em backup compartilhado nem no Git:**
- `.cache/` (credenciais cifradas, sessão e QR da ponte, filas, diagnósticos);
- tokens e arquivos DPAPI, que só abrem na mesma conta do Windows e não migram;
- relatórios de hardware;
- conversas privadas.

## 5. Nova conta de ChatGPT ou Claude
- **Sem migração automática:** memória, assinatura e sessões não migram. Uma nova conta do ChatGPT precisa de **autorização própria** no GitHub e da **recriação das automações**, como a auditoria horária no minuto 30 (horário da Bahia); veja `DECISOES.md`.
- **Para o Claude:** o prompt recorrente dos ciclos está em `DECISOES.md`.
- **Primeiros passos de quem retomar:**
  1. ler `CLAUDE.md`, depois `CHECKPOINT.md`;
  2. rodar `node tools/regress.mjs`;
  3. ler as revisões pendentes com `tools/pr-reviews.mjs`.
