# Mapa do código — onde mexer em cada coisa

Site estático em pt-BR, sem `package.json`. Cada arquivo `.js` da raiz é carregado por `index.html` (e listado em `names` de `build.mjs`). O índice automático de arquivos e símbolos está em `docs/dev/INDEX.md` (`node tools/dev-index.mjs`); este mapa diz **para que serve cada camada**. Nomes abaixo conferidos na raiz do repositório em 2026-12-10.

## Camadas

| Camada | Arquivos principais | Para que serve |
|---|---|---|
| Dados reais | `real-base.js`, `real-players-0..6.js`, `leaguepedia-data.js`, `tournament-players-data.js`, `roster-data.js`, `transfers-data.js`, `staff-data.js`, `team-org-data.js`, `team-kits-data.js`, `team-palettes-data.js`, `event-data.js`, `relations-data.js` | Fatos de jogadores, times, elencos, transferências. Gerados por `tools/` e CI (Leaguepedia, CC BY-SA). Nunca inventar fato histórico. |
| Adaptação de dados | `leaguepedia-adapter.js`, `roster-apply.js`, `roster-projection.js`, `roster-snapshot.js`, `transfers-apply.js`, `data-switch.js`, `ratings.js` | Transformam os dados em modelo de jogo; `ratings.js` calcula a nota (simulada, rotulada como tal). |
| Mídia | `champion-art.js`, `media-apply.js`, `photo-local.js`, `staff-photos.js`, `ui-teamlogos.js`, `ui-leaguelogos.js`, `ui-imgfallback.js`, pastas `photos/`, `logos/` | Retratos, escudos e fallback rotulado. Nunca remover acervo. |
| Motor | `engine.js` (núcleo; `E.simulate`, `E.forecast`, `E.squadMatch`, `E.coverVacancies`, `E.vacancyMoves`), `draft-planner.js`, `draft-phase.js`, `sim-long.js`, `career-growth.js`, `anim-timeline.js`, `arena-model.js` | Simulação de partidas e draft. `E.simulate` é embrulhado por vários módulos; o miolo só deve mudar com teste de golden hash. |
| Carreira | `career-jobs.js`, `staff.js`, `staff-base.js`, `staff-market.js`, `academy.js`, `trials.js`, `transfer-talks.js`, `player-relations.js`, `inbox.js`, `challenges.js`, `market-filters.js` | Mercado, staff, base, caixa de entrada, relações. |
| Ultimate Team | `ut-cup.js`, `ut-contracts.js`, `ut-rivals.js`, `ui-ut.js`, `ui-packanim.js` | Cartas, copa offline, pausa do coach (`ut-cup.js` `decide`/`coachState`). |
| Relatório | `match-report.js`, `match-why.js`, `round-note.js` | Relatório da partida e "Por que perdi?" (texto sem afirmar o que a previsão não sustenta). |
| Interface | `ui-*.js` (uma tela por arquivo), `ui-shell.js`, `*.css` (`tokens.css`, `style.css`, `premium.css`, `ui-shell.css`, `ui-broadcast.css`) | Telas registradas em `window.NEXUS_VIEWS` e no array `nav`. Cores e fontes por tokens (`tests/token-lint`). |
| Arena | `dom-arena.js`, `ui-anim3d.js`, `anim3d-art.js`, `graphics-settings.js` | DOM Arena: mapa 2D animado, pausa do coach, replay. Toda animação vem de evento real. Dedicatória ao DOM: não remover. |
| Conta e online | `nexus-auth.js`, `login-config.js`, `ui-login.js`, `ui-account.js`, `ui-terms.js`, `ui-owner.js`, `ui-takedown.js`, `takedown.js`, `nickname.js`, `rooms-config.js`, `rooms-http.js`, `ui-rooms.js`, `session-trace.js`, `ui-logs.js`, `firebase/firestore.rules`, `server/rooms-server.mjs`, `server/match-pool.mjs`, `server/alert-log.mjs` | Login, termos, apelidos, Salas, logs privados, painel de remoção. Regras do Firebase quem publica é o titular. |
| Saves | `nexus-store.js`, `nexus-store-v2.js`, `ui-store.js`, `ui-store-v2.js`, `save-version.js`, `save-reset.js`, `ui-wipe.js` | Três camadas de persistência (localStorage, IndexedDB, reforçado). Versão antiga é descartada com aviso "Entendi". |
| Build e entrega | `build.mjs`, `vercel.json`, `.github/workflows/`, `tools/open-after-release.mjs`, `tools/beta-access.mjs` | `dist/` é o que a Vercel publica. Arquivo novo de interface entra em `index.html` e em `names`. |
| Qualidade | `tests/*.test.mjs`, `tests/browser/*.mjs`, `tests/golden/engine-golden.json`, `live-demo/run.mjs`, `tools/regress.mjs`, `tools/mem-guard.mjs`, `tools/secret-scan.mjs` | Regressão (~9 min com `--jobs 3`), Live Demo, hash do motor. |

## Onde mexer em cada coisa

- **Resultado de uma partida:** `engine.js` (`match`, `pressure`, `E.simulate`). Muda o golden hash: commit de código e commit do hash separados, com 100 partidas medidas e o espelho por tática.
- **Algo que só aparece na tela:** o `ui-*.js` da tela; texto e cores por tokens. Rodar `token-lint`, contraste e `no-gold`.
- **Draft:** regras e IA em `draft-phase.js`; o que o jogador vê em `ui-draft-phase.js`. Olhar o draft não pode gravar no save (`E.vacancyMoves` é puro; quem grava é `E.simulate`).
- **Previsão de vitória:** `E.forecast` em `engine.js`. Não está calibrada (erro fora da amostra de 11 pontos); não mostrar como verdade.
- **Aleatoriedade:** a lógica de jogo recebe `rng`; sem `rng`, a partida usa `E.matchRng` (semente em `s.matchSeed`). Nada de `Math.random` direto.
- **Campo novo no save:** migração idempotente (`migrateCareer`, `migrateGrowth`) tolerando a versão atual sem o campo; se muda partidas, subir a versão em `save-version.js`.
- **Ocultar algo sob pedido:** `takedown.js` (lógica) e `ui-takedown.js` (painel do titular); regra em `firebase/firestore.rules` (`config/takedown` público só com tipo, id e data; motivo e auditoria em `config/takedown-private`).
- **Tela nova:** `window.NEXUS_VIEWS` + `nav`, arquivo em `index.html` e em `build.mjs`, passo em `live-demo/run.mjs` (função `feature`).
- **Dados de jogadores:** nunca à mão; scripts em `tools/` e CI. Idade vem de `birthdate`, ausente é `null`.

## Armadilhas conhecidas

- Vários módulos embrulham `E.simulate` (engine, season, career-growth, draft-phase, match-report, inbox, staff): a ordem de carga importa e o `rng` padrão passa por todos.
- A tela de Configurações recolhe qualquer bloco com classe `panel`; blocos novos usam outra classe.
- O tratador global de cliques reage a `data-a`; botões de painéis próprios usam outro atributo (`data-td`).
- `build.mjs` com Live Demo ou navegador aberto recarrega a aba: construir só com a demo parada.
