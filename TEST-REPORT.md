# Relatório de testes

Execução local em 2026-12-02, Windows 11, Node 26.14.0. Só está listado o que realmente rodou.

## 2026-12-10 · Lote T (c. tema do clube)
- Regressão completa sem cache 165/165 (558 s, DOP 3). Live Demo 81/81, 0 erros de página. secret-scan do dist 0 bloqueantes.
- `tests/browser/team-theme.mjs` (paiN, LOUD, FURIA; desktop e celular) e `tests/browser/arena-crest-size.mjs` ok.
- Não testado: contraste medido tela a tela no navegador (garantido por construção: mesma luminância do vermelho); Salas com servidor.

## Atualização 2026-12-10 (fim do dia): Lote M no HEAD 99f5e30
Executado de verdade nesta máquina (Windows 11, Node 26.14.0, Edge headless via Playwright).
- Regressão completa sem cache `node tools/regress.mjs --jobs 3`: **163/163** em 488,8 s. Antes dos commits M4/M5: 160/160 em 518,8 s.
- Live Demo `--ci`: **80/80**, 0 erros de página.
- `engine-golden-hash`: ok (100 partidas), inalterado por M4 e M5.
- Testes novos: draft-peek-pure, match-seed (com controle negativo), draft-flex-hidden, browser/draft-search-debounce, browser/takedown-panel, takedown, firestore-rules (uma única regra aberta, de leitura), caso M5 em match-why.
- Calibração da previsão: 60 estados x 20 partidas; erro fora da amostra 9,8 -> 11,0 pontos; não aplicada.
- Não testado: regras do Firestore em emulador; save v1 real; tempo de save no dia ~20000.

## Atualização 2026-12-10: Bloco A, motor E0/N1/E10 e P1-1/2/3/16
Executado de verdade nesta máquina (Windows 11, Node 26.14.0, Edge headless via Playwright).
- Regressão completa `node tools/regress.mjs`: **142/142** em 908 s no HEAD 7a94a63.
- Testes novos: `engine-tactic-symmetry` (espelho e vermelho balanced idêntico), `forecast-no-hire` (12 clubes; varredura de 262 carreiras: 0 contratações), `feed-event-time`, `ut-first-pack` (200 sementes), `sim-draft-open`, `inbox-better-bench` (reprova sem a mudança), `portrait-helper`; de navegador: `arena-crest-stable`, `draft-kit`, `toast-not-covered` (reprova com o CSS antigo).
- Live Demo `--ci`: 70 -> 75/76; o único erro era o passo de Salas (laboratório), ajustado depois e **não rodado de novo** (rodada encerrada por pressão de memória).
- Não testado: Live Demo 76/76; botão Ir ao draft (P1-16) e mensagem do P1-3 em navegador; vídeo do piscar (exigiria baixar o ffmpeg).

## Atualização 2026-12-09 (noite): lotes 1A, 1B e 1C do beta
Executado de verdade nesta máquina (Windows 11, Node 26.14.0, Edge headless via Playwright):
- Regressão offline `node tools/regress.mjs`: 132/132 em 754 s (antes do publish de 409e934). Rodadas anteriores do dia: 127/127 e 129/129.
- Navegador real contra `dist` local: ut-avatar, ut-ficha, ut-tv, touch, match-why, save-version, menu-lite, terms, img-fallback, rooms-honest, focus-visible (249 controles; autoteste: sem indicadores, 235 falhariam), round-note.
- Unitários novos: match-why, save-version, no-inline-handlers, round-note, data-integrity.
- Token-lint: 491 cores soltas e 180 font-size px, sem regressão.
- NÃO rodou ou não passa: `tests/browser/nav-inventory.mjs` e `smoke.mjs` (falham ao importar o Playwright; já era assim, fora do CI); a automação não passa do login Google do beta, então o beta foi conferido só por versão, arquivos servidos e tela de login; Live Demo (`node live-demo/run.mjs --ci`) não foi executada neste ciclo; celular físico; CSP real.

## Atualização 2026-12-08
- **Simulação longa (`tests/bench/long-run.mjs 20`, a2a9717):** sementes 2026 e 7: 255 s e 250 s, 349 e 347 partidas, save 1.226 KB e 1.206 KB, caixa final R$ 39,8 mi e R$ 40,3 mi, escalação e contratos íntegros.
- **a766a7b e d62da7f:** CI reprovado (item "Configurações" sem nome no celular); corrigido em 5a243b3, CI verde.
- **cd1147e:** regressão local 108/108 e Live Demo local 58/58; CI verde.
- **a2a9717:** CI verde; promoção da demo com Live Demo 59/59, 0 erros de página.

## Atualização 2026-12-07
- **c3d1288, 66ca4c1, 2f8789e:** CI verde. **2f8789e:** promoção da demo com regressão verde e Live Demo 56/56, 0 erros de página. Sem conferência no celular.
- **fd393b0:** CI verde; promoção da demo com regressão verde e Live Demo 56/56, 0 erros de página. Aparência da ficha sem conferência visual manual.
- **0e796be:** CI verde; promoção da demo privada com regressão verde e Live Demo 56/56, 0 erros de página. Sala e torcida sem conferência visual manual.
- **fa3e9b9:** CI falhou na Live Demo (ordenação do mercado reordenada por foto); corrigido em 0e796be.
- **b152878:** CI verde.
- **bd81c6c** e **a46f785:** CI verde.
- **45acaeb:** CI falhou na Live Demo (botão de recuperação sem efeito). **c137486:** CI verde; teste `ut-rescue` falha com o erro antigo.
- **ea7b415:** regressão 103/103 (328 s), CI verde, Live Demo 54/54, demo privada promovida.
- **87cdbd5:** regressão local 104/104; **CI falhou** na Live Demo (passo do pacote do UT). Corrigido em **6ec07c3:** CI verde; Live Demo local não concluída (memória); demo não promovida.
- **Branch de teste:** 106/106 antes dos patches 06 e 10; depois deles, só testes focados (col-sim, col-worker, friends, ut-opening, token-lint, build-names, rooms-server), todos verdes.

## Atualização 2026-12-05 11:30 UTC (ciclo 117)
- **dc333ea:** regressão 90/90 (963 s), CI verde, Live Demo 51/51 (0 erros de página), demo privada promovida.
- **Homologações anteriores do ciclo:**
  - 70d874b: 90/90, CI verde, Live Demo 50/50;
  - ee3dec1: 89/89, CI verde, Live Demo 50/50;
  - 0ef16a8: 88/88, CI verde;
  - b0e3cc2: 87/87, CI verde;
  - 24d0b62: 86/86, CI verde.
- **Falhas reais encontradas:**
  - 18812b8: Live Demo 49/50. A contagem das salas apagava a tática escolhida (reproduzido no navegador; corrigido em ee3dec1).
  - 5ecb195: regressão 76/87. token-lint por cor solta (corrigido em b0e3cc2).
- **Manual, um processo por vez:** `tools/career-stress.mjs`. Com a liga real (CBLOL 2026) os invariantes valem; LOUD 5-7 e depois 16-2, FURIA 16-1 e depois 17-0.

## Atualização 2026-12-04 22:10 UTC (ciclo 114)
- **259ced4:** regressão 79/79 (1015 s), CI verde, Live Demo 49/49 com 0 erros de página, demo privada promovida.
- **b7d8905** (DOM MAP LAB + defer): regressão 79/79 (1072 s), CI verde, Live Demo 49/49, demo promovida.
- **0131528:** regressão 77/77, CI verde, Live Demo 49/49 (passo novo: título único e saldo único por tela), demo promovida.
- **8be98b5:** CI **falhou**. O token-lint acusou 2 cores soltas a mais. O push foi feito só com testes rápidos; corrigido em c52cec6. Regra nova: a regressão completa roda antes de todo push.
- **VM DOM-HOMOLOG (7e8cb95):**
  - rooms-server: 2 usuários + terceiro, concorrência, replay, reinício, entrada hostil;
  - migração v1→v2 idempotente;
  - rooms-pool: 6/6 pares, 309 MB;
  - anti-tamper verde dentro do Linux.
- **Testes novos:**
  - ai-failover;
  - lp-logo-catalog;
  - audit-status;
  - decision-effects (estatística em dados conhecidos e reprodutibilidade);
  - map-lab (partida real sem incoerência; 7 quebras propositais detectadas; regressão entre versões apontada).
  - wikidata-media ganhou os casos BvP e GodV: identidade errada recusada.
- **Medições:**
  - **carga com defer** (Edge headless, 7 rodadas alternadas, medianas): jogo utilizável 764 → 637 ms, carga 963 → 872 ms, 0 erros;
  - **efeito das decisões** (200 pares cada, mesmas seeds): escalação +20,5 p.p., contratação +17,5, draft +51; treino não demonstrado (+2,5, IC −2,2 a 7,2);
  - **DOM MAP LAB:** 0 incoerências em 12 seeds, com snapshot alinhado ao segundo 55 do minuto.

## Atualização 2026-12-04 16:05 UTC (ciclo 113)
- **e9f3f4f:** regressão 75/75 (901 s), Live Demo 48/48 com 0 erros, CI verde, demo privada promovida.
- **bc0a63c:** regressão 74/74, Live Demo 47/47, CI verde.
- **market-filters.test.mjs (novo):** 1310 jogadores no mercado, 1032 com idade conhecida, 297 com término de contrato.

## Atualização 2026-12-04 15:10 UTC (ciclo 112)
- **51b2edb:** regressão 74/74 (900 s), Live Demo 47/47 com 0 erros de página, CI NEXUS offline regression verde, demo privada promovida.
- **0202e60 (anterior):** regressão 72/72 e Live Demo 46/47, com um passo desatualizado depois corrigido. O CI falhou (git-audit sem `.cache`) e foi corrigido em 51b2edb.
- **Capacidade (`node tools/rooms-capacity.mjs --write`):** todas as medições 10/25/50 pares, em linha e com pool, concluídas sem falha.
- **Testes novos:** `rooms-pool` e `wikidata-media`; `ai-window` ganhou o caso de datas inválidas. Testes de token verdes após os passos 1 e 2.

## Atualização 2026-12-04 13:45 UTC (ciclo 111)
- **Live Demo com transmissão (90f0e73):** 46/46, 420 s, 0 erros de página.
- **Transmissão sem limite de FPS:** medida pelo painel, chegou a 38–65 FPS com atraso de 55–152 ms e CPU de até 100% nos picos, por isso foi limitada a 30 FPS.
- **Testes novos, todos verdes e no CI:** `live-stream`, `roster-projection` e `git-audit`; `dom-panel` atualizado.
- **Painel:** captura a 1600×900, sem rolagem, com a seção "IAs resolvendo".
- **Pendente:** regressão completa, Live Demo e CI deste estado (em execução).

## Atualização 2026-12-04 13:20 UTC (ciclo 110)
- **Regressão:** `node tools/regress.mjs` em a0e36d8, 68/68 em 909 s.
- **Worktree wt-monitor3:**
  - `tests/dom-panel.test.mjs` (novo, no CI) ok;
  - `tests/dom-monitor.test.mjs` ok;
  - captura do painel pelo Edge headless a 1600×900: tudo visível, sem rolagem.
- **Pendente:** a primeira Live Demo com captura de quadros, depois da integração.

## Atualização 2026-12-04 12:30 UTC (ciclos 108–109)
- **Regressão:** 65/65 (061ac92), 66/66 (71ef375, com `tests/ai-window.test.mjs`) e 67/67 (8ef6040, com `tests/sem-reserva.test.mjs`).
- **Live Demo `--ci`:** 44/44, depois 45/45 (passo da janela da IA) e 46/46 (passo sem Reserva IA), sempre com 0 erros de página.
- **Testes isolados:** `tests/roster-gaps.test.mjs` e `tests/dom-monitor.test.mjs` (faixa de status) verdes.
- **Falhas intermediárias corrigidas antes do commit:**
  - a janela da IA parava quando uma rodada só tinha recusas;
  - premissas do teste sem-reserva (bye do usuário, paiN sem atirador e Vivo Keyd sem meio no catálogo);
  - barra invertida perdida no heredoc do teste do monitor.

## Atualização 2026-12-04 10:45 UTC (ciclos 105–107)
- **Regressão:** `node tools/regress.mjs` 63/63 (2844f18, 7298abb), 63/63 (332124e) e 64/64 (9dd3ff8, com o novo `tests/dom-monitor.test.mjs`).
- **Live Demo `--ci`:**
  - 44/44 com 0 erros de página em todas as rodadas finais;
  - três rodadas seguidas 44/44 para fechar `arena-mk-flaky`;
  - falhas intermediárias, todas corrigidas antes do commit:
    - ação da copa capturada pelo handler `ut*`;
    - squad incompleto no passo da demo;
    - leitura da Arena antes do `seek`;
    - um marcador encoberto, intermitente.
- **Testes novos ou ampliados:**
  - `ut-cup`: química, copa, probabilidades comparadas com 6.000 cartas e reciclagem;
  - `visual-audit`: mapa das fotos da comissão vindas da Leaguepedia, com caso de caminho inseguro;
  - `dom-monitor`: estados por evidência, sanitização e reconhecimento de processos.
- **Coleta da Leaguepedia:**
  - a API localizou 175 escudos e 2 fotos;
  - a CDN de imagens recusou os 177 downloads (HTTP 403), então 0 arquivos foram gravados.
- **Teaser:** a V2 (narrada, 24,9 s) e a V3 (vitrine legendada, 48,8 s) foram renderizadas, e os quadros foram conferidos a partir do arquivo gravado.

## Atualização 2026-12-04 05:40 UTC (lote visual, antes do teaser)
- **Regressão:**
  - `node tools/regress.mjs` passou com 60/60 em 757 s, antes de entrar o teste novo.
  - Duas rodadas anteriores falharam e foram corrigidas: token-lint, por um font-size a mais, e dev-turbo, por estado inválido e falta de `blockedBy` na fila.
- **`tests/visual-audit.test.mjs` (novo):** passa.
  - Cobre a regra de identidade das fotos da comissão; achou e eu corrigi um bug real: campos vazios contavam como time em comum.
  - Verifica a auditoria do catálogo inteiro: 0 caminhos quebrados, 0 divergências e `staff-photos.js` em dia.
  - Verifica os adversários montados pela lista de elenco documentada.
- **Simulação direta pelo motor** (LOUD, Fluxo W7M, paiN, RED, FURIA, KT, T1, BLG, G2): 0 ocorrências de "Reserva IA" nos resultados.
- **Live Demo `--ci`:**
  - 39/39 com 0 erros de página, incluindo pela primeira vez as Salas online com dois navegadores;
  - depois 40/40 com o passo novo (escalação incompleta leva ao Elenco; o card VS tem 2 escudos).
- **Capturas a 1280×720:** menu sem corte (aside com 1280 px de largura útil); conferi Central com paiN (incompleta) e Fluxo W7M (completa).

## Atualização 2026-12-04 05:30 UTC (HEAD 945cda3)
- **Regressão:** `node tools/regress.mjs` 58/58 em e70670c (344 s) e 58/58 em 308b1a6 (366 s).
- **`rooms-server.test.mjs`:** HTTP real em 127.0.0.1 e SQLite em disco.
  - Cobre: dois usuários e um terceiro; privada/pública; convite e recusa; convite antigo; tentativas de burlar o Pronto; partidas concorrentes resultando em uma única execução; replay compartilhado; partida após expiração (409); reconexão; `sinceRev`; limite de taxa; 413 em partes; logout; expiração de sessão; reinício; migração v1→v2.
  - Falhas reais encontradas pelo teste e corrigidas: handle do banco aberto após recusa de versão (EPERM ao apagar); expectativas 409→404 por causa da resposta uniforme.
- **`ut-contracts.test.mjs`:** as novas transições (convite limpo, expiração em decline/play, seed com chave) ok.
- **`lab-vm.test.mjs` (novo):** o plano da VM recusa encaminhamento fora de 127.0.0.1, rede bridged ou host-only e outra VM.
- **CI:** `rooms-lab` success em 65f0e6b, e70670c e 308b1a6. A regressão falhou em 65f0e6b (estado da fila) e passou em e70670c.
- **Não executado:** Live Demo nesta rodada, porque não houve mudança de interface. A VM ainda não foi criada.

## Atualização 2026-12-04 02:30 UTC (HEAD 2ce9fd5)
- **Regressão:** `for t in tests/*.test.mjs` 54/54 (exit 0).
- **Live Demo:** `node live-demo/run.mjs --ci` 38/38, 0 erros de página (relatório 2026-12-04T02-15-04).
  - O passo Salas cria uma sala privada e confirma que "Pronto" fica bloqueado com squad incompleto.
  - Depois trava com o elenco de teste rotulado e vai até o resultado.
  - Verifica que o save da carreira não mudou.
- **Falhas reais nesta rodada, corrigidas antes do commit:**
  - `token-lint` (px e cores fora dos tokens);
  - passo inserido fora da função da demo;
  - item de menu não registrado, porque `nav` não é `window.nav`.
- **`rooms-ui.test.mjs` (novo):**
  - sem servidor;
  - squad inválido bloqueado;
  - squad válido até resultado imutável (repetir devolve o mesmo resultado);
  - save intacto;
  - botões de teste ausentes e inertes num transporte não local.
- **`token-contrast`:** novo par `--text-dim` sobre `--surface-3` (5,28:1).

## Atualização 2026-12-03 22:45 UTC (HEAD 78b3022)
- **Regressão:** `node tools/regress.mjs` 48/48 em 235 s (exit 0).
- **Live Demo:** `node live-demo/run.mjs --ci` 35/35 (exit 0). O passo novo usa duas abas reais no mesmo save.
- **`store.test.mjs`:** duas instâncias, falha entre as gravações do texto e do meta, save antigo, sem inundação de cópias, cópias concorrentes e erro de cópia visível.
- **`pr-post.test.mjs` (novo):** bloqueios e ausência de falsos positivos. **`pr-reviews.test.mjs`:** quatro agentes.
- **Execuções reais do Gemini:** isolamento, escrita efetiva, UT-01 e PROT-01.
- **Contagem de pulados:** a regressão relata arquivos aprovados, não testes pulados. É uma lacuna conhecida, apontada pelo Gemini.

## Regressão offline (`tests/*.test.mjs`)
| Suíte | O que cobre | Resultado |
|---|---|---|
| `store.test.mjs` | **Ampliado (2026-12-03).** Reproduções da auditoria DBA: restaurar a cópia mais antiga preserva o alvo; cópia adulterada recusada; falha ao gravar uma cópia não apaga as anteriores; seq monotônico com cota cheia repetida; estado "mirror-pending" e callback atrasado ignorado | Aprovado |
| `private-demo.test.mjs` | **Novo.** Selo da demo, retenção sem apagar a atual, a anterior ou a de sessão aberta, `current.json` atômico, launcher (identidade, versão presa, path traversal recusado, reaproveitamento) | Aprovado |
| `token-contrast.test.mjs` | **Novo.** 17 pares de tokens contra WCAG 2.1 AA (texto ≥ 4,5; UI ≥ 3) | Aprovado |
| `arena-model.test.mjs` | **Ampliado.** Parser único de objetivos, fronteiras de timer, rewind, seek repetido, inibidores atuais × histórico, `jumpTo` com relógio simulado | Aprovado |
| `leaguepedia.test.mjs` | Identidade, fotos, adaptação de dados | Aprovado |
| `ratings.test.mjs` | Calibração por posição, amostras pequenas, dados ausentes | Aprovado |
| `draft.test.mjs` | Draft determinístico, elegibilidade, bans, conforto | Aprovado |
| `season.test.mjs` | 11 partidas completas, determinismo, save JSON, tabela, playoffs, nova temporada | Aprovado |
| `ai-market.test.mjs` | Mercado de IA, orçamento, proteção do elenco, persistência | Aprovado |
| `fearless.test.mjs` | **Novo.** Final BO5 forçada a 2-2 e jogo 5 na base real: 50 campeões distintos, sem repetição na série, bans e posições respeitados, reset ao fim da série. Base demo sinalizada como insuficiente | Aprovado |
| `growth-sponsors.test.mjs` | **Novo.** Idade real, jovem evolui, veterano cai, limites 45 e potencial, reserva evolui menos, determinismo; patrocínios: propostas, cotas, pagamento semanal exato, expiração, sandbox, bônus de vitória, saves antigos e campos corrompidos | Aprovado |

| `draft-phase.test.mjs` | **Novo.** Ordem oficial dos 20 passos, legalidade, ações ilegais recusadas, IA bane conforto do adversário, lock na partida, save no meio do draft, estado corrompido, Fearless BO5 por draft alternado, determinismo | Aprovado |
| `arena-model.test.mjs` | **Novo.** 60 partidas: renascimento exato no feed, ninguém morre duas vezes antes de renascer, KDA = placar em cada instante de abate (3.970 verificações), totais finais = linha do motor, seek independente da ordem, desempate sem Nexus destruído (sintético; nenhum desempate real nas sementes), saves antigos sem o campo novo | Aprovado |
| `arena-model.test.mjs` (ampliado) | Famílias de ícone para todos os itens do motor; poses de ataque/impacto só em abates (abatedor, assistências, vítima) e nenhuma pose fora das janelas de abate | Aprovado |
| `transfer-talks.test.mjs` | **Novo.** Migração; pedido explicado e nunca abaixo do mínimo; recusa, contraproposta pela média e aceite; encerramento após 3 tentativas com bloqueio de 28 dias; pedido do atleta (reserva, prazo); registro via E.negotiate com taxa e salário acertados; prazo de 14 dias; caixa insuficiente; cancelamento; limite de 5; Inbox sem repetição; neutralidade sem negociações | Aprovado |
| `staff.test.mjs` | **Novo.** Migração de bloco ausente/corrompido; mercado determinístico, fictício, 3 por função, renovado por período; luvas, salário semanal no livro-caixa, rescisão; saída por atraso e por fim de contrato; caixa insuficiente; preparador reduz cansaço; treinador aumenta desenvolvimento (mesma semente); sem contratação o save é idêntico ao build sem staff.js | Aprovado |
| `store.test.mjs` | **Novo.** Save principal é exatamente o JSON do estado (meta separada e monotônica); cota cheia é reportada e o espelho guarda o estado mais novo, que a recuperação escolhe; principal corrompido ou ausente → espelho; espelho inválido nunca vence principal válido; backups sem duplicata, mais novos primeiro, limitados a 5, restauráveis, com e sem espelho; falha do espelho não derruba o save | Aprovado |
| `determinism.test.mjs` | **Novo** (auditoria P1). Armadilha de Math.random em treino, liga, partida de cartas, pacotes, virada de temporada, respostas da Inbox e simulação delegada: 0 chamadas. Manual = rápido em 5 sementes (11, 22, 33, 44, 55) com comparação textual estrita e, em caso de falha, semântica. Pausa + recarga do save + retomada = execução contínua. Casos negativos: sementes diferentes e decisão de treino diferente precisam divergir. Invariantes após uma temporada delegada | Aprovado |
| `sim-long.test.mjs` | **Novo.** Save antigo e bloco corrompido; avanço rápido de uma semana com treino delegado idêntico ao mesmo jogo feito à mão (mesma semente); determinismo de um mês; modo partida sem treino oculto; parada nos playoffs e no fim da temporada; com a Inbox: parada por mensagem e 3 temporadas seguidas com contratos, elenco sem duplicatas, escalação completa, save ≤ 900 KB (medido 476 KB) e Inbox ≤ 150. Rodado 4 vezes seguidas sem falha após a correção de determinismo | Aprovado |
| `inbox.test.mjs` | **Novo.** Save antigo sem caixa de entrada, boas-vindas única, 1 relatório por partida, idempotência após 3 recargas, patrocínios rotulados como ficção, lida/arquivada persistem, removida não volta, filtros e busca, aviso de contrato único, bloco corrompido saneado, limite de 150, determinismo entre motores | Aprovado |
| `inbox-actions.test.mjs` | **Novo.** Pedido de minutos a cada 4 partidas, resposta única, promessa cumprida (+5) e quebrada (−10) uma vez só, explicação (−3), entrevista (+2 titulares), renovação cumprida (+4) e quebrada (−8), recarga e sync sem reaplicar, opção forjada e livro de efeitos adulterado sem ganho, promessas corrompidas saneadas | Aprovado |

`node build.mjs`: aprovado (26 arquivos, 1.281 retratos com SHA-256 conferido).

## Navegador (`tests/browser/smoke.mjs`, Edge headless)
- Desktop 1440×900 e celular 390×844: 8 telas renderizam; tela de patrocínios mostra 3 propostas; assinar funciona; contrato persiste após recarregar.
- 1 erro de console: 404 sem requisição visível pela página, provavelmente `/favicon.ico` (não existe no projeto). Não investigado a fundo.
- Ainda não roda no CI.

## Shell (capturas Edge headless, 2026-12-02)
- 1366×768, 1920×1080 e 390×844: título DOM Esports Manager, 4 grupos, 10 itens, sem navegação duplicada, sem rolagem horizontal, 0 erros de página; tecla 2 abre Elenco, ? abre atalhos.

## Live Demo (`live-demo/run.mjs`)
- 2026-12-03: responsividade. `--viewport` novo (vazamento horizontal medido a cada passo): 360x740 e 390x844 28/28; 1366x768@125% 29/29; padrão 29/29; 0 vazamentos. `tools/responsive-audit.mjs`: 91 combinações tela×largura, 0 vazamentos.
- 2026-12-03 (ciclo 69): teste real do titular (etapa 1): conexão, mensagem enfileirada, resposta entregue. Regressão 39/39 depois de c0043d4.
- 2026-12-03 (ciclo 68): casos novos em `bridge-session`, `bridge-qr` e `bridge-channel`; regressão 39/39. Sem conexão real; Live Demo não executada (sem mudança no jogo).
- 2026-12-03 (ciclo 67): `ip-inventory.test` novo; regressão 39/39; bundle restaurado com `trials` e `academy` ok. Live Demo não executada (sem mudança no jogo).
- 2026-12-03: QR automático (e9abb17) e playbook de PI (1ce76e4).
  - Regressão 38/38 (novo `bridge-qr.test`).
  - Política da Riot conferida na fonte oficial.
  - Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03: gate pré-pareamento e leitor de revisões (b5eaf83).
  - Regressão 37/37 (novo `pr-reviews.test`; `bridge.test` e `bridge-channel.test` ampliados).
  - Leitor real: 163 comentários, 101 revisões, 8 pendentes identificadas.
  - Nenhuma conexão real. Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03: sessão WhatsApp testável (8b3f09d).
  - Regressão 36/36 (novo `bridge-session.test`, com socket falso).
  - Relatório DOM Turbo dos ciclos 61–63 em `docs/dev/CYCLE-REPORT.md`.
  - Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03: canal issue #2 (a847060).
  - Regressão 35/35; `bridge-channel.test` ampliado (sincronização com API simulada).
  - `channel-sync --dry` contra a issue real: 0 postados, 0 aplicados.
  - Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03: diagnóstico WhatsApp (25ba913).
  - Regressão 35/35; `bridge.test` ampliado (classificação de desconexões e regra do 9º dígito); `bridge-channel.test` aprovado.
  - Execução local relatada pelo titular, não executada por Claude: `--selftest` OK (2×), `--run` sem QR em terminal elevado.
  - Nenhuma conexão real feita por Claude. Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03: peneiras (524b962).
  - Regressão 35/35 (novo `trials.test`).
  - Live Demo headless 29/29, 0 erros de página. O novo passo de peneiras roda numa cópia do save e o restaura. O 1º run deu 28/29: o seletor da Academy pegava a seção de peneiras; corrigido no mesmo commit.
  - Captura: `docs/v5/peneiras-elenco.png`.
- 2026-12-03: DOM Turbo (07b7903).
  - Regressão 34/34 (novo `dev-turbo.test`: fila, relatório e chave do cache); a reexecução com `--cached` foi um acerto de cache.
  - Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03: ponte WhatsApp endurecida (1177f0c).
  - Regressão 33/33.
  - Novo `bridge-channel.test`, com número fictício: protocolo e fluxo simulado ponta a ponta; DPAPI com ciphertext adulterado, migração e ACL; sonda de isolamento própria; sem porta de entrada, TLS preservado, número cru fora dos logs.
  - Autoteste do Baileys não executado (negado pelo sistema de permissões). Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03: piloto WhatsApp (5c5d31f).
  - Regressão 32/32 (novo `bridge.test` com mensagens maliciosas simuladas e fila SQLite).
  - Smoke da CLI sem dependências: `--status`, `--run` sem titular recusado, kill switch.
  - `npm audit` com 0 vulnerabilidades no lockfile fixado.
  - Pareamento real não executado (depende do titular). Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03 02:40: monitor de desenvolvimento (950b915).
  - Regressão 31/31 (novo `monitor.test`: 401 sem token, 405 em escrita, sanitização, atualidade, 108 ms).
  - Captura em 390 px no Chromium, sem overflow nem erros; Safari real não testado.
  - Sem mudança no jogo, então Live Demo não executada.
- 2026-12-03 02:22: Academy no Elenco (6269076).
  - Regressão 30/30 (novo `academy.test`).
  - Live Demo `--ci` 28/28, 0 erros (novo passo com carreira T1 temporária e restauração do save).
  - Capturas da seção em 1366 e 390 px; sem overflow.
- 2026-12-03 02:11: organização das equipes (cae134b).
  - CI `teams-leaguepedia` (run 47017004637) com sucesso: 208 equipes encontradas, 54 não encontradas.
  - Regressão 29/29; Live Demo `--ci` 27/27, 0 erros.
- 2026-12-03 02:00: ambiente de desenvolvimento (a391a69, f28b39a).
  - `mem-guard.test` (limites, paginação, pausa e retomada com leitores injetados, sem exaurir memória).
  - Verificação real: 7,05 GB disponíveis, 0 páginas/s, cerca de 4 s.
  - Live Demo `--ci` 27/27 com pausa entre passos.
  - `tools/regress.mjs`: 28/28 em 135,7 s; `--cached` instantâneo com código idêntico.
- 2026-12-03 01:38: internacionais 2026 (decfd5b).
  - CI pedido 3 (run 47012503996) com sucesso.
  - Regressão 26/26; Live Demo `--ci` 27/27, 0 erros.
  - Captura com Karmine Corp: linha "Internacionais (documentado): MSI 2026 · Worlds 2026 · Play-In/Main Event", sem erros de página.
- 2026-12-03 01:22: Tier 1 de outras regiões (de4822a).
  - CI `events-leaguepedia` pedido 2 (run 47010409344) com sucesso.
  - Regressão 26/26; Live Demo `--ci` 27/27, 0 erros; auditoria com 0 erros.
- 2026-12-03: auditoria da comissão e tier pelo lineup (58e89b2, b902b61).
  - Regressão 26/26; auditoria com 0 erros.
  - Sem mudança de interface, então Live Demo não executada.
- 2026-12-03 00:56: inscrições por evento.
  - CI `events-leaguepedia` (run 47006708357) com sucesso, commit df1d641; 22 páginas de evento.
  - Correção do CBLOL 2026 (84a3195): regressão 26/26; Live Demo `--ci` 27/27, 0 erros; auditoria com 0 erros e 0 conflitos.
- 2026-12-03: auditoria do catálogo (8642eb5).
  - Regressão 25/25 (novo `catalog-audit.test`, com falhas injetadas).
  - `node tools/audit-catalog.mjs`: 0 erros.
  - Sem mudança de interface, então Live Demo não foi executada neste commit.
- 2026-12-03 00:36: integridade competitiva (5fe8267).
  - `league-base.test` reproduz o caso Juventus Gaming White com a regra antiga e passa com a nova.
  - Regressão 24/24.
  - Live Demo `--ci` 27/27, 0 erros de página. O passo Temporada verifica os participantes documentados e o rótulo.
  - Uma execução intermediária deu 26/27 (Central): só 3 equipes tinham elenco completo. Corrigido incluindo os participantes documentados com elenco parcial ('Reserva IA' sem nome nas vagas).
- 2026-12-03 00:12: piloto V5 do Complexo.
  - Regressão 23/23. Live Demo `--ci` 27/27, 0 erros de página (nova verificação: marcadores V5 em todos os prédios).
  - Hit-test diurno e noturno sem falhas; 390 px sem overflow.
  - ui-perf complex (3 execuções): V4 764 ms, 14,5 MB, 7 795 nós, 1 long task → V5 738 ms, 12,1 MB, 7 585 nós, 0 long tasks.
- 2026-12-02 23:58: etapas 5 e 6 da comissão técnica.
  - `staff.test.mjs` §9 (delegação): limiares padrão sem treinador, treinador forte e fraco, limites, legado nunca decide, determinismo.
  - `staff-market.test.mjs` §7 (promoção): novato recusado, prazo inválido sem efeito, promoção sem custo, vaga ocupada sem efeito.
  - Regressão 23/23. Live Demo `--ci` 27/27, 0 erros de página. Novos passos: delegação nomeia o treinador contratado; promoção do primeiro jogador listado.
- 2026-12-02 23:35: comissão só real (P1).
  - `tests/staff.test.mjs` reescrito. Cobre:
    - nenhum mercado gerado;
    - legado sem salário nem efeito, remoção sem custo e migração idempotente;
    - contratação atômica, folha, rescisão e duplicidade;
    - atrasos, fim de contrato, efeitos, neutralidade e mensagens.
  - As fixtures existem só no teste.
  - Regressão 23/23. Live Demo `--ci` 26/26, 0 erros de página. O passo antigo de contratação fictícia virou remoção de legado sem custo + rescisão de real com 4 semanas exatas.
- 2026-12-02 23:18: etapa 4 da comissão técnica.
  - Novo `tests/staff-market.test.mjs`. Cobre:
    - regras de situação e termos determinísticos;
    - propostas inválidas sem efeito;
    - recusa e espera, contraproposta e contratação atômica com débito exato;
    - sem contratação dupla, efeito igual ao fictício, folha e renovação;
    - atomicidade (vaga ocupada, sem caixa) e migração idempotente.
  - Regressão 23/23. Live Demo `--ci` 26/26, 0 erros de página. Novo passo: proposta a 90%, contraproposta, aceite.
- 2026-12-02 23:06: etapa 3 da comissão técnica.
  - Regressão 22/22 (`staff-base` com filtros, ordenação e comparação).
  - Live Demo `--ci` 25/25, 0 erros de página. Novo passo: filtrar, comparar duas pessoas, abrir o perfil.
  - Sem overflow em 1366 e 390 px. ui-perf Central: 764 ms.
- 2026-12-02 22:35: `tests/staff-sync.test.mjs` (sem rede).
  - Cobre mapeamento de funções, exclusão de jogadores, reconstrução do histórico, situação conservadora, fechamento inferido, idempotência, nenhum agente livre vindo da coleta, precedência da revisão e ida e volta do arquivo.
  - Regressão 22/22. O coletor roda só no CI.
- 2026-12-02 22:25: `tests/staff-base.test.mjs`, com pessoas fictícias.
  - Cobre validação (vínculos simultâneos, EMPREGADO sem equipe, livre com vínculo aberto, situação sem fonte, salário real, funções e situação inválidas, entrada corrompida), agentes livres só confirmados, e atributos determinísticos de 1 a 100 com confiança.
  - Regressão 21/21.
- 2026-12-02 22:17: Patrocínios e UT V4.
  - Capturas a 1366 e 390 sem estouro nem erros.
  - Live Demo: o passo de Patrocínios confere que o contador de propostas bate com o motor; o do UT confere o invólucro V4.
  - ui-perf (5 execuções): sponsors 640 → 649 ms; cards 727 → 738 ms; heap estável.
  - Regressão 20/20 e Live Demo `--ci` 24/24.
- 2026-12-02 21:58: draft e DOM Arena V4.
  - Capturas do draft e do replay da Arena (após partida rápida) a 1366 e 390. Os estouros de 152 px e 27 px a 390 foram corrigidos.
  - ui-perf pickban (5 execuções): 672 → 680 ms.
  - Regressão 20/20 e Live Demo `--ci` 24/24.
- 2026-12-02 21:47: Complexo e Temporada V4.
  - Capturas a 1366 e 390 sem estouro nem erros.
  - Live Demo: o passo do Complexo confere a moldura; o da Temporada confere uma linha por equipe, a nossa destacada e resultados após partida.
  - ui-perf (mediana de 5):

    | Página | Utilizável | Heap |
    |---|---|---|
    | Complexo | 698 → 692 ms | 16,4 → 16,3 MB |
    | Temporada | 643 → 673 ms | 14,5 MB nas duas |

  - Regressão 20/20 e Live Demo `--ci` 24/24 após cada mudança.
- 2026-12-02 21:30: Mensagens V4.
  - Capturas a 1366 e 390 sem estouro. O passo da Live Demo confere que o contador de não lidas do palco bate com o motor.
  - ui-perf inbox, 5 execuções: 645 → 667 ms e heap 14,6 → 14,7 MB. Uma leitura inicial de 3 execuções (+23%) foi ruído.
  - Regressão 20/20 e Live Demo `--ci` 24/24.
- 2026-12-02 21:18: Mercado V4 e lazy-load de retratos.
  - Capturas a 1366 e 390 sem estouro; busca por "loud" retorna 23 linhas; radar com 10 entradas rotuladas.
  - ui-perf market (mediana de 3):

    | Métrica | Clássico | V4 | V4 com lazy |
    |---|---|---|---|
    | Utilizável | 804 ms | 828 ms | 754 ms |
    | Heap | 16,3 MB | 17,7 MB | 16,4 MB |
    | Fotos | 52 arquivos, 521 KB | igual | 27 arquivos, 266 KB |

  - Regressão 20/20 e Live Demo `--ci` 24/24 após cada commit.
- 2026-12-02 21:00: correção de sobreposição da Central e Elenco V4.
  - Hit-test (`elementFromPoint`) de Jogar, Simular e notícias com 5/5 e com vagas, a 1366, 1920 e 390: nenhuma cobertura. O hit-test entrou no passo Central da Live Demo.
  - Elenco V4: capturas a 1366 e 390 sem estouro. ui-perf roster, clássico → V4: utilizável 744 → 668 ms, heap 12,8 → 14,5 MB, nós 3.156 → 3.455, essenciais +3,7 KB gzip, 144 fps.
  - Regressão 20/20 e Live Demo `--ci` 24/24 após cada mudança.
  - Coleta CBLOL no CI: 4 runs bem-sucedidos e 32 entradas, todas não verificadas.
- 2026-12-02 20:45: coletor de elencos.
  - `tests/roster-sync.test.mjs` (sem rede): mapeamento de posições, mesclagem idempotente sem rebaixar entradas revisadas, cursor de 5 times com reinício, lista branca de literais Cargo, ida e volta do arquivo, validação e elenco só com confirmados.
  - Regressão 20/20.
  - O coletor não foi executado nesta máquina; roda só no CI (pedido 1 em 547368f).
- 2026-12-02 20:26: integração V4.
  - Central, shell e pré-jogo: regressão 19/19 (com `tests/rosters.test.mjs`), build e Live Demo `--ci` 24/24 após cada etapa.
  - Passos atualizados para a nova estrutura: Central, entradas da partida, contador de mensagens e "Menu horizontal: compactar e expandir".
  - Desempenho com `ui-perf.mjs` (1366×768, mediana de 3), na ordem V3 → Central V4 → shell V4:

    | Métrica | V3 | Central V4 | Shell V4 |
    |---|---|---|---|
    | Utilizável | 898 ms | 915 ms | 891 ms |
    | Heap | 14,6 MB | 12,5 MB | 12,5 MB |
    | Interação | 74,8 ms | 42,5 ms | 39,3 ms |
    | Essenciais (gzip) | 632,4 KB | 636,6 KB | 637,5 KB |

  - O RSS do navegador não foi medido.
- 2026-12-02 19:38: o job live-demo do CI falhou em dbd4b31 e 06546b8 (este só com protótipos estáticos), sempre no passo "Armazenamento" com "Element is not attached to the DOM": o painel re-renderiza quando a lista de backups chega do IndexedDB. O helper `click` agora tenta de novo, até 2 vezes, só para esse erro. Local `--ci` 24/24.
- 2026-12-02 19:15: fluxo persistente testado no navegador: ao vivo → recarregar (continua em Partida), pós-jogo → recarregar (continua em Pós-jogo), matchFlow corrompido e chave inexistente → pré-jogo sem erro; histórico sempre 1. Regressão 18/18; Live Demo `--ci` 24/24 (passo do fluxo agora recarrega a página).
- 2026-12-02 19:05: piloto visual — capturas antes/depois de Central e pré-jogo a 1366×768 e 390 (sem estouro; botão Simular quebrando linha no celular corrigido). Passo da Central da Live Demo apontava para a estrutura antiga e falhou; atualizado. Regressão 18/18; build; `--ci` 24/24.
- 2026-12-02 18:36: picos de memória de todas as 18 suítes medidos (máx. 235 MB; determinism era 9,9 GB → 227 MB, 102 s → 45 s). Clique noturno no campus reproduzido às 18:30 (rect da sombra) e corrigido. CI remoto em 8d16cc6: regression e live-demo **verdes**. Regressão 18/18 (também com heap limitado a 1,5 GB); build; `--ci` 24/24 (passos novos: clique noturno e pontos de entrada da partida).
- 2026-12-02 17:23: menu v2 a 1366, 1920 e 390 sem estouro horizontal; recolher 76 px e expandir conferidos; rótulos cortados (espaço do atalho) corrigidos. Regressão 18/18; build; `--ci` 23/23 (novo passo do menu).
- 2026-12-02 17:10: mapa da Arena capturado aos 15 min de uma partida ao vivo (1366); rótulos inicialmente sob torres e personagens, reposicionados. Regressão 18/18; build; `--ci` 22/22.
- 2026-12-02 16:56: auditoria de retratos: 1655 jogadores, 1281 retratos no pacote V12, 0 órfãos e 374 sem retrato autorizado; 404 simulado → 2 marcações photo-failed registradas; busca de Turtlaren mostra a silhueta. Fluxo: azul e vermelho, segundo clique não duplica a partida (histórico 1), sem toast de placar. Corrigido durante a validação: estado "terminada" da Arena vazando da partida anterior (pós-jogo prematuro em 2 de 4 partidas). Regressão 18/18; build; `--ci` 22/22 (novo passo do fluxo).
- 2026-12-02 16:23: retratos da Central antes/depois a 1366, 1920, 1093 (equivale a 125%) e 390; scrollWidth = clientWidth em todas; 3 fotos 220×220 sem falha; vagas abertas preservadas. Selo de posição UT conferido. Regressão 18/18; build; `--ci` 21/21.
- 2026-12-02 16:12: campus v2; capturas 1366×768 (mapa, loja selecionada, museu com foco 200%) e 390×844 sem erros de página; corrigidos: painel lateral herdando regra global de aside, museu sobre a via. Regressão 18/18; build; `--ci` 21/21 (passo do complexo agora seleciona a loja, verifica interior e zoom e entra pelo painel).
- 2026-12-02 16:00: complexo em pixel art; capturas dia/noite a 1366×768 e 390×844 sem erros de página; corrigido: rótulos sobrepostos e cortados (agora sobre os telhados). Regressão 18/18; build; `--ci` 21/21.
- 2026-12-02 15:50: Central redesenhada; capturas 1366×768, 1920×1080 e 390×844 sem erros de página; corrigidos: coluna de logo vazia quebrando nomes (selo de iniciais), fotos grandes demais a 1920. Regressão 18/18; build; `--ci` 21/21 (novo passo: titulares e perfil).
- 2026-12-02 15:39: Ultimate Team redesenhado. Capturas 1366×768 e 390×844 (lobby, abertura, revelação, squad, coleção) sem erros de página; corrigidos: verso espelhado na virada (camadas separadas), ícones de posição, mapa do squad acima da altura da tela. Regressão 18/18; build; `--ci` 20/20 (novo passo: pacote, revelação, squad automático).
- 2026-12-02 15:12: regressão 18/18; build; `--ci` 19/19 (negociação em fases até o registro), 0 erros.
- Medição descartada: rodadas extras de refinamento do draft (ideia para o analista) venceram 28/48 contra 29/48 da rodada única em 4 equipes; sem ganho, o analista segue adiado.
- 2026-12-02 14:55: staff.test.mjs ampliado (mensagens de fim de contrato, atraso e saída; sem repetição após nova sincronização e recarga; neutralidade mantida); regressão 17/17; build; `--ci` 18/18, 0 erros.
- 2026-12-02 14:47: regressão offline 17/17; build; `--ci` 18/18 (novo passo: contratar e dispensar), 0 erros.
- 2026-12-02 14:25: `--ci` 17/17 (novo passo: cópia, alteração, restauração e save íntegro), 0 erros; memória livre 9,6 GB antes da execução.
- Benchmark de persistência `tests/bench/persist.mjs 20 2026,7`: ver tabela em ROADMAP (Persistência).
- 2026-12-02 14:10: regressão offline 15/15 em 3 min 13 s (antes 7 min 08 s); build; `--ci` 16/16, 0 erros.
- Benchmark `tests/bench/long-run.mjs 20 2026`: 20 temporadas, 344 partidas em 117 s; save 1.234 KB (histórico limitado a 300 partidas = 1.126 KB; Inbox limitada a 150); elenco sem duplicatas, escalação válida, todos com contrato.
- 2026-12-02 13:40: `--ci` 16/16 (novo passo: delegar treino e simular uma semana; parou em proposta de patrocínio), 0 erros.
- Regressão offline completa 14/14 após mudança em career-growth.js.
- 2026-12-02 13:08: `--ci` 15/15 (novo passo: complexo, clique em prédio e em atalho), 0 erros. Capturas do complexo em 1920, 1366 e celular, sem rolagem horizontal.
- 2026-12-02 12:55: `--ci` 14/14, 0 erros (personagens, ícones, faixa do draft). Capturas de perto da Arena e do draft em 1920×1080.
- 2026-12-02 12:36: `--ci` 14/14 (novo passo: responder mensagem com consequência), 0 erros de página.
- 2026-12-02 12:27: `--ci` 13/13 (novo passo Mensagens: filtrar, abrir, arquivar; Central com 4 painéis), 0 erros de página.
- 2026-12-02 12:18: `--ci` 12/12 funcionalidades (inclui novo passo do shell), 0 erros de página.
- Headless (modo CI, Edge 158): 9/9 funcionalidades aprovadas, 0 erros de página. Carga inicial ~0,7 s, partida ~0,45 s, heap ~15 MB, save ~112 KB.
- Visível: a primeira execução falhou no treino porque o painel da demo cobria o botão; o executor agora confere o alvo real do clique. Demo contínua reaberta na tela do usuário.
- Job `live-demo` adicionado ao CI; ainda não confirmado no GitHub.

## Falhas encontradas e corrigidas neste ciclo
1. **Fearless na base demo:** com 4 campeões por posição, o draft travava no jogo 2. Agora o interruptor recusa e explica.
2. **Inflação de notas:** o treino de mecânica dava +1 com 18% de chance por dia, com potencial móvel (`rating+6`). O elenco chegava a 99 em meia temporada e o resultado não era reproduzível.
3. **Propostas de patrocínio perdidas:** a migração trocava o array no meio de um `push`. Agora filtra no próprio array.

## Lacunas conhecidas
- Bônus de título dos patrocinadores não tem teste ponta a ponta (exige ganhar playoffs); só a recusa de partida após o fim da temporada foi testada.
- Sem testes de desempenho, carga, segurança ou temporadas múltiplas longas.
- A CI no GitHub ainda não rodou sobre estes commits até o push.
