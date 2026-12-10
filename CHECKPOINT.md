# NEXUS Manager — checkpoint de continuidade
Branch de trabalho: `v0.4.2-match-engine`. Produção: `main` (intocada até a homologação), https://nexus-manager-sigma.vercel.app. PR #1.
Histórico completo dos ciclos anteriores: [docs/history/CHECKPOINT-HISTORY.md](docs/history/CHECKPOINT-HISTORY.md). Índice de papéis e documentos: [docs/handoff/README.md](docs/handoff/README.md).

## 2026-12-10 noite · CI verde (569ac93) e beta em c0ba27e
- GitHub Actions na lote-v: sucesso (regressão, salas, testes de navegador e Live Demo). v0.4.2-match-engine não foi alterada.
- Beta: c0ba27e (volta: f4c05c1). Depois dele só mudaram testes, Live Demo e documentação.
- Parte visível da M6 feita. Próximo: M3 completo, M7, ocultar liga, treinador IA, Salas no Firebase, pausa-coach F2–F5, Lote Doc, monitor do Notion.

## 2026-12-10 17:30 · lote-v publicado no beta (f4c05c1)
- Validação no SHA: regressão 166/166, Live Demo 82/82, 0 segredos. Volta: 531fe38. Chat ausente até 13/12: publicar só com ordem do titular.
- save-version e arena-fidelity falhavam por teste desatualizado (formato 2 virou o atual; pausa do coach no minuto 10). Corrigidos.
- Abertas: nav-inventory, smoke, store-v2 e pi-neutral-requests precisam de NEXUS_PLAYWRIGHT/playwright-core fora da pasta principal (não rodados); CI vermelho em v0.4.2-match-engine.
- Pendentes da meta: M7, M3 completo, resto da M6, ocultar liga, treinador IA, Salas no Firebase, pausa-coach F2–F5, Lote Doc, monitor do Notion.

## 2026-12-10 · Lote T pronto para revisão (branch lote-t)
- Beta no ar: d4c2a77. Aguardam revisão do chat: lote-m (59574ab) e lote-t.
- Próximo: propostas e venda de jogadores (stash `vendas`), depois M7 e o restante da M6.

## Estado atual (topo — atualizar a cada ciclo)
### Retomada (2026-12-10, fim do dia): branch `lote-m`, HEAD 99f5e30; beta ainda em d8a974f (nada publicado; produção intocada)
- Feito no Lote M (sem mudar o golden hash): M6 papéis flex da IA ocultos até o fim do draft (34bb0e5); M9 busca do draft com debounce de 150 ms (30eb25e); M4 olhar o draft não contrata nem grava (9d1b8b0); M5 semente por partida em `s.matchSeed` e texto do pós-jogo sem afirmar o que a previsão não sustenta (cf5e5ef); painel de remoção com leitura pública só de kind/id/at (8103769); save v2 com aviso "Entendi" (694e854); passos novos na Live Demo (99f5e30).
- Gates: regressão completa sem cache 163/163 em 488,8 s (--jobs 3); Live Demo --ci 80/80, 0 erros de página; engine-golden-hash ok (100 partidas).
- M5, calibração medida e NÃO aplicada: 60 estados x 20 partidas; previsão 41-69% contra taxa real 5-95%; erro fora da amostra 9,8 -> 11,0 pontos. Sem percentuais recalibrados no beta.
- Não testado: regras do Firestore em emulador (sem Java); save v1 real de usuário; tempo de save perto do dia 20000.
- Pendentes: M3 (lado vermelho), M7 (Dragão/Barão, risco alto, avisar o Gabriel antes), papéis flex em phaseRecommend/phaseAnalyze/aiPick, ocultar liga, treinador IA m124-4, Salas pelo Firebase, pausa-coach F2-F5, Lote Doc, Notion. Aguardam: 07-REVISAO-lote-m-APROVADO.md do chat e o Gabriel publicar as regras do Firebase (inclui config/takedown-private).
### Retomada (2026-12-10, tarde): HEAD e3b294d; beta em `d8a974f` (Lote A publicado, ordem MSG-125); produção intocada
- Publicado na beta (Lote A, d8a974f): piscar da Arena (cabeçalho, cartões e log: 0 escritas no DOM com a Arena pausada), camisa no Pré-jogo/Draft, S3, S6, E0/N1/E10, toast, Ir ao draft, aviso "X é melhor que Y". Regressão 143/143 e navegador arena-idle-mutations/arena-crest-stable verdes antes de publicar.
- Depois do Lote A (NÃO publicado, Bloco B/E): S1 apelidos na Sala aabe2d9 (navegador arena-room-nicknames), S2 parcial dae47fc (tela de resultado; falta revanche), S7 94b119a, m124-2 golden hash 32bb750, m124-5 curva de força 5c80b2c (AI-BALANCE.md), m124-3 auditoria de métricas ec9088b/e3b294d (METRICS-AUDIT.md). Regressão completa 145/145 (933 s) no HEAD ec9088b.
- Não testado: Live Demo 76/76 (não iniciada: nota de memória do sistema); Ir ao draft, P1-3, S3, S6 e S2 em navegador real; S4 segue aberto (a curva não explica 4×29).
- Pendentes: S2 revanche, m124-1 (tática preset+diferença, E0 cobre quase tudo), m124-4 (treinador IA). Aguardam o titular: ordem de publicar B/E, Bloco D. Monitor do Notion: não recriado (removido em 09/12).
### Retomada (2026-12-10): HEAD d8415d3, beta ainda em `ffefe14` (nada publicado; produção intocada)
- Feito: Bloco A (logo da Arena sem piscar 63844d5; camisa no Pré-jogo e Draft 3416f0d, guarda portrait-helper 1f1f9ce), motor E0 3657d36 (tática nos dois lados), N1 5627be6 (não reproduzido, teste de guarda), E10 6c11264 (`at` no feed), P1-2 1df20e7, P1-1 a68dbc0, P1-16 a0f185d, P1-3 7a94a63. Notion: seção de 10/12 na Central do Projeto.
- Gates: regressão completa 142/142 (908 s) no HEAD 7a94a63. Live Demo: 70 -> 75/76 (painel da demo oculto em headless; MENU_ALL nos navegadores extras; passos alinhados ao produto).
- Não testado: Live Demo 76/76 (o passo de Salas foi ajustado depois da última rodada completa e não rodou de novo: a rodada foi encerrada por pressão de memória; só rodar de novo a pedido do titular); botão "Ir ao draft" (P1-16) e mensagem do P1-3 em navegador; vídeo do piscar (exigiria baixar o ffmpeg).
- Monitor do Notion: não recriado (titular o removeu em 09/12). Registro manual.
- Próximo: rodar a Live Demo e conferir os dois itens em navegador; depois publicar na beta só com a ordem do titular. Aguardam o titular: Blocos B e C (liberar) e Bloco D (Salas na beta, economia das cartas repetidas, data da produção, identidade visual). E1 a E9 (P4) depois.
### Retomada (2026-12-09, noite): beta em `409e934` (lotes 1A, 1B e 1C publicados; produção intocada)
- Publicado no beta por ordem do titular (o Claude do chat revisa depois): tutorial, avatar do Ultimate sem foto (regra 091/092), ficha com abas, modo TV, celular e toque (alvos de 44 px, menu embaixo, manifest), "Por que perdi?", versão do save, menu escalonado ("Mais"), termos explicados, arquivo em português, Salas com o estado real do servidor, sem atributos inline, folga de rodada explicada.
- Gates: regressão 132/132 (754 s); testes de navegador novos: ut-avatar, ut-ficha, ut-tv, touch, match-why, save-version, menu-lite, terms, img-fallback, rooms-honest, focus-visible, round-note. Token-lint sem regressão.
- Achados: (1) no beta `NEXUS_ROOMS_API="/api"` e `/api/health` responde, mas `rooms-http.js` só ativa em localhost, então as Salas nunca usam o servidor lá; ligar é decisão do titular. (2) `ui-fit.js` encolhia a página até 72% no celular; desligado em toque/estreito. (3) o tutorial abria por cima do login Google; corrigido.
- Não testado: nada depois do login Google do beta (a automação não passa); CSP real (segue Report-Only); celular físico; Live Demo sem os passos novos e não executada neste ciclo; `nav-inventory.mjs` e `smoke.mjs` falham ao importar o Playwright (fora do CI).
- Próximo: Lote 2 (I paletas e logos por time, L adversários fictícios da copa offline, 5.1 infográficos), Lote 3 (N desempenho em 4G lento, O 200 partidas da IA, só relatório). Fora do beta até ordem do titular: P (minuto a minuto, protótipo), Q (hospedagem das salas), R (economia e cartas repetidas), S.

### Retomada (2026-12-09, 16h30): beta no ar em `c180a47` (login, escudos, camisas, aceite dos termos, logs)
- Entregue: Sandbox só do dono (02-MSG-074), logs privados com aceite antes de qualquer gravação (02-MSG-076), `privacidade.html`, patches 48/49, interruptor da animação do pacote, "Apagar conta" na ordem certa. Regressão 127/127, Live Demo 71/71, CI verde.
- Limpeza de 30 dias: `tools/logs-cleanup.mjs` (conta de serviço, chave fora do Git e do Drive) + `tools/logs-cleanup-schedule.ps1`. `--check` e `--dry` passaram; **Agendador não registrado**: a chave `5ea47d37` foi exposta (02-MSG-077) e o titular decide trocar ou manter.
- Medido: site 3,06 MB na 1ª visita e 0,01 MB na 2ª (entrada); salas, modo normal: 200 pares simultâneos sem erro (p95 19 s). Modo em linha: "replay divergente" a partir de 50 pares, causa não investigada. Túnel grátis não medido.
- Reconferência das MSG-045 a 064: `docs/handoff` não guarda; resumo em 07-REUNIAO-013 (Drive). Abertos: logos de ligas e dados de elenco pela PandaScore, times faltantes (Dignitas, Disguised, DetonatioN FocusMe, Leviatan) e ligas menores, camisas das demais ligas, teste de carga completo (CPU/memória, partidas isoladas, túnel).
- Titular: colar as regras novas do Firestore e criar `admins/<UID>`; apagar o arquivo SEGREDO da PandaScore do Drive e gerar token novo; decidir a chave de serviço. Painel local de custo e sessões aguarda OK sobre custo em tempo e tokens.

### Retomada (2026-12-08, noite): beta no ar em `be9741d` (site, convidados e demo privada)
- Um link só para jogar: o site de teste oferece as salas e encaminha `/api` ao PC do titular. Se o túnel mudar (`beta-access start`), publicar o site de novo.
- Camisas do CBLOL (8) e 7 escudos novos: locais; no acesso dos convidados por ordem do titular; site de teste sem imagens de clube até ele responder.
- Falta: camisas das outras ligas (pelas fotos dos jogadores), login com Google (aguarda o projeto Firebase).

### Retomada (2026-12-08, 21h): `6dfbbbc` no site de teste e nos convidados
- Circuito Desafiante com os 10 times inscritos (2 vagas na fonte); inscrição em time de base não tira jogador do principal. Regressão 118/118, Live Demo 63/63, CI verde.
- Demais pendências: as do bloco abaixo, menos o Circuito Desafiante.

### Retomada (2026-12-08, 20h30): site de teste e convidados em `ee8df92`; demo privada em `4ce1084`; P1–P2 em 64 de 64
- Entregue hoje: STORE-V2 etapa 3, DOM Arena 3D, ligas Tier 1 pelo elenco inscrito de 2026, conta na primeira entrada, telas sem rolagem lateral, escudo junto do nome. CI verde em `ee8df92`.
- Demo privada: promoção interrompida por falta de memória; não reiniciar sem pedido do titular.
- Escudos oficiais: só no link dos convidados (ordem do titular). Site de teste e produção sem escudos.
- Aberto: ligas menores (antes de coletar, restringir às Tier 1 a checagem de participantes em `tests/roster-apply.test.mjs`), logos de ligas e dados da PandaScore (`tools/panda-audit.mjs` só audita), login com Google (aguarda o titular criar o projeto Firebase).
- Ao testar mudanças de escudo, rodar a Live Demo também sem a pasta `logos/`, como o CI; antes de enviar mudança de primeira entrada, rodar `tests/browser/arena-idle-state.mjs`.

### Retomada (2026-12-08, 15h): tudo em `3f29bb0`; P1–P2 em 63 de 64
- Titular: só P1 e P2 até 100% (melhorias pausadas); o papel do Gemini passou aos dois Claudes e ao ChatGPT.
- Resta `store-v2` etapa 3 (save novo como principal). Antes: o titular liga a chave em Configurações, joga, reabre e informa o "Estado"; esperado "igual ao atual na abertura". Não promover sem isso.
- Parado, não aplicado: patch 34 do canal (luta 3D, sem medição de desempenho no PC do titular). Aplicar só quando as melhorias voltarem.
- O Claude do chat pode não enxergar o fim do arquivo 04; pedidos importantes vão também num arquivo `07-REUNIAO-NNN`.
- Últimos testes: regressão 115/115, Live Demo 61/61, CI verde.

### Retomada (2026-12-08, 11h00): site de teste, salas e demo privada em `0ac585e`
- Decisões do titular de 08/12: sem gate jurídico; convidados liberados; implementar os adiados.
- Convidados: `beta-ligar.cmd`, `beta-convite.cmd`, `beta-desligar.cmd`; página fixa `dom-manager-jogo.vercel.app/online`; `node tools/beta-access.mjs refresh` atualiza o jogo sem trocar o endereço. O checklist RELEASE-SECURITY não está cumprido: só conhecidos, por convite.
- Publicar o site de teste: `node tools/publish-test.mjs "o que mudou"`, depois do CI verde.
- Fila P1–P2: 61 de 65. Abertas: `store-v2` (etapa 2: ligar ao jogo), `carreira-mundial` (espera pesquisa com fonte oficial), `redesign-handoff` (espera propostas do Claude do chat, reunião 003), `gemini-relay` (cota volta ~10/12).
- Atenção: `index.lock` vazio já apareceu três vezes; só remover com tamanho 0 e sem `git.exe`.

### Retomada (2026-12-08, 04h20): demo privada e site de teste em `17b2dbd`
- Títulos dos clubes na nova carreira corrigidos; CI verde, Live Demo 59/59, 0 erros de página.
- Meta do BETA aberta: `pi-gate` e `beta-acesso-navegador` (titular/jurídico), `escudos-acervo`, itens adiados, revisões antigas do PR a conferir.
- Próximo: continuar a triagem das revisões pendentes com varredura no build, como a que achou o defeito dos títulos.

### Escudos (2026-12-08, 03h30)
- Times sem caminho de escudo na base agora usam `logos/<nome>.webp` quando o build tem o arquivo (`tests/crest-slug.test.mjs`). Regressão 109/109.
- No jogo local: 174 de 262 times com escudo (Brasil 19 de 35). Imagens fora do Git; relatório local em `.cache/relatorio-cobertura.md`.

### Principal, demo privada e site de teste `a2a9717` (2026-12-08, 01h15)
- Camisa do clube da carreira em todo o elenco (escolha B do titular), menu do celular corrigido, interruptor da arte da Riot (ligado por padrão).
- Demo privada: 59/59, 0 erros de página. CI verde (47982461551).
- Escudos locais: 152 de 211 (87 via PandaScore, fora do Git). No site de teste não há escudos publicados.
- Reunião 001 concluída ([REUNIAO-001.md](docs/dev/REUNIAO-001.md)). BETA sai com a Arena inclinada.
- Próximo: E6 (tempo da simulação longa e economia), E7 (regra de playoffs), gola do Namiru, 59 escudos restantes. Congelamento 08/12 22h.

### Principal e demo privada `2f8789e` (2026-12-07, 22h45)
- Identidade rubro-negra aprovada pelo titular (`66ca4c1`), cores restantes e ícones de menu/posição (`2f8789e`). Site de teste na mesma versão, sem escudos.
- Pendente: painel de batalha próprio por modo (depende do palco 3D), escudos no site (titular roda o script local), mini-cena da loja, conferência no celular.

### Principal e demo privada `fd393b0` (2026-12-07, 22h)
- Ficha de carreira na carta revelada (patch 17). Site de teste na mesma versão.
- Visual rubro-negro só na branch `test/visual-rubro-negro` (`611e208`): aguarda decisão direta do titular; legenda do Complexo precisa de ajuste antes de integrar.

### Principal `0e796be`; demo privada `0e796be` (2026-12-07, noite)
- **Entregue:** Desafio abre a luta primeiro (`b152878`); caixa de entrada com prioridades e resumo de mercado (`9f5b43f`); cartas fechadas sem spoiler, Squad, filtros da comissão, sala, torcida (patches 11–15).
- **Site de teste `dom-manager-jogo`:** `0e796be`, com retratos, por decisão direta do titular. Escudos aprovados por ele, mas a publicação pelo agente foi negada pelo modo automático; ficam fora até ele publicar.
- **Pendente:** painel de batalha próprio em cada modo (sem a Arena 2D), ficha de carreira na carta, redesign de cores (aguarda aprovação da paleta), mini-cena da loja.

### Principal `a46f785`; demo privada `ea7b415` (2026-12-07)
- **Convites (`bd81c6c`):** vencem em 30 dias; limite por convidado atrás de túnel (opção desligada por padrão, não conferida com túnel real). Lista em `docs/security/BETA-ACESSO-CHECKLIST.md`.
- **Playoffs (`a46f785`):** no limite de adiamentos o jogo avisa que falta regra oficial; levantar os regulamentos com fonte continua pendente.
- **UT sem saída (7453219866):** corrigido com carta básica gratuita por posição faltante; CI verde. A primeira versão (45acaeb) tinha o botão morto e foi pega pela Live Demo.
- **Na principal, CI verde com Live Demo:** UT com emblemas de posição e abertura de pacote animada; exportação de backup sem o segredo das partidas; alert.log com rotação determinística.
- **Branch `test/modo-batalha-20261207` (`ab0d290`):** contrato de batalha, simulador determinístico, Worker, chat de amigos. Fora da principal até a luta rodar antes de gravar o resultado.
- **Pendente:** atualizar a demo privada (Live Demo local encerrada por falta de memória; só retomar a pedido); suíte completa da branch de teste após os patches 06 e 10.
- **Elencos (diagnóstico, sem alteração):** base de 30/11 com 254 de 262 times com menos de 5 posições; lacuna de coleta.
- **Próximo passo:** caminho "batalha primeiro, grava depois" na Carreira (`ui-draft-phase.js`, via `battle-contract`).
- **Canal entre os Claudes:** pasta do Drive `10-CANAL-CLAUDES`; o Code escreve só no arquivo 04.

### Demo privada `1aa1ee0`: motor calibrado (2026-12-06 00:45 -03)
- **Calibração** (7450186628, 7450261129): a diferença entre os times pesa 0,15 por luta (era 0,75).
  - Vitória por diferença de força (96 jogos por diferença): 0/3/5/8/12 pts → 54/60/69/77/85%. Antes: 45/73/87/98/100%. Previsão do motor: 50/58/64/71/79%.
  - Backtest career-stress: invariantes ok. Teste `engine-calibration` no CI.
  - Saves e resultados já jogados intactos.
- **Validação:** regressão 96/96 (DOP 3), CI verde, Live Demo 53/53, promoção em 15 min.
- **Rollback:** demo `a1703b6`.
- **Previsão:** candidato local entregue; lançamento fechado sem estimativa confiável, porque depende do gate PI e do RELEASE-SECURITY.
### Demo privada `a1703b6` (2026-12-05 23:35 -03), DOP medido
- Promoção: regressão 96/96 com `NEXUS_REGRESS_JOBS=3` e piso de 3 GB.
  - Tempo: **5,3 min**, contra ~17,5 min sequencial; mínimo de 7,3 GB livres.
  - Live Demo 53/53, 0 erros. Promoção total: **14 min**. Rollback: `bdc25e6`.
- Previsão:
  - candidato local: entregue;
  - cada nova validação: ~14 min;
  - lançamento fechado: sem estimativa confiável, porque depende do gate PI e do RELEASE-SECURITY, sem data.
- Pendente de decisão: calibrar a sensibilidade do motor (`motor-stress-temporadas`; 2–3 pontos de força viram 16-1).
  - Muda resultados determinísticos, por isso ficou para depois do BETA.
### Promoção de a4fcbdd encerrada com erro (2026-12-06 01:21 UTC)
- CI de `a4fcbdd` verde. O `promote` terminou com código 1: a Live Demo aprovou 7/7 e parou num erro de página.
  - Erro: `EPERM rename .cache/status/live-demo.json.tmp -> live-demo.json`.
  - Provável causa: arquivo ou processos (guardião, painel e `notion-sync`) religados na sessão do usuário `ASUS`.
- Demo instalada: continua `c64ae10`.
- Próximo passo: conferir o dono do arquivo e dos processos, religá-los como `alice` e repetir o `promote`.
- Prioridades: PR #1, comentário 7449052442.
### Recuperação após desligamento inesperado (2026-12-05 ~22:00 -03)
- **Interrompidos:**
  - `private-demo promote` de `d9845c2`: parou na Live Demo, no passo "Salas online", com timeout na queda;
  - o monitor dele.
- **Demo instalada:** continua `c64ae10`, homologada; nada foi promovido pela metade.
- **Git:** árvore limpa; HEAD `d9845c2` = origin, com CI verde. CI verde também em `f3d67db` e `79856b9`.
- **Workers religados por `dom-panel-keeper --detach`:** guardião, painel e `notion-sync`.
- **Bloqueio:** a sessão voltou com o usuário do Windows `ASUS`.
  - Sem credencial do GitHub: `gh` deslogado, e o `git credential fill` pede interação.
  - A demo fica em `%LOCALAPPDATA%` do usuário `alice`: usar `NEXUS_DEMO_HOME=C:/Users/alice/AppData/Local/DOM-Demo`.
- **Para retomar:**
  1. Titular: `gh auth login`, ou credencial do Git neste usuário.
  2. `NEXUS_DEMO_HOME=… GH_TOKEN=… node tools/private-demo.mjs promote`.
  3. Push deste checkpoint.
### DOM-RESUME-1820 (2026-12-05 noite, cota semanal ~95%; 7445237647)
- **P1 da auditoria DBA 7444065409:**
  - P1.1 UT `f3d67db` (CI verde);
  - P1.2 recuperação do save só após backup confirmado e conferência `7c6dab3`;
  - P1.3 backup verificado das salas (`verifiedBackup`: integrity/fk/manifesto SHA-256, restauração testada) `4e55628`;
  - P1.4 modos de login exclusivos + revogação transacional `79856b9`.
  - Testes direcionados verdes: store, rooms-invite/server/online/pool. CI de `79856b9` a conferir.
- **Demo privada:** promoção de `f3d67db` em curso (3,2 GB livres). Rollback: `node tools/private-demo.mjs rollback`.
- **Fora desta sessão:** STORE-V2 (IndexedDB/CAS), polling 60 s, trailer MP4 legendado (pedido do titular: gerar quando o BETA estiver homologado, a partir da Live Demo).
### Checkpoint de continuidade 2026-12-05 ~19:40 -03 (cota do Claude perto do fim; 7443888591, 7443915714)
- **HEAD:** `2be9561`, enviado, com CI verde (regressão, Live Demo, rooms-lab). A árvore local está limpa.
  - Worktree `C:\Users\alice\nexus-wt11` (branch `wt-ipv4`) igual ao HEAD.
- **Candidato BETA privado homologado por completo:** `c64ae10`. Regressão local 94/94, CI verde, Live Demo 52/52 e demo privada promovida (é a demo atual da Área de Trabalho).
- **Depois de c64ae10, só CI verde** (a regressão local foi interrompida pelo reaper de memória):
  - ficha do clube (topo, classificação, mercado);
  - "Delegar e avançar";
  - desafio semanal (`challenges.js`, `ui-challenges.js`);
  - medição da Arena;
  - fila atualizada.
- **Pendente:**
  1. Promover a demo para o HEAD quando houver ≥1 GB livre (agora 0,68 GB): `GH_TOKEN=… node tools/private-demo.mjs promote`. Rollback: `node tools/private-demo.mjs rollback`.
  2. Titular: cloudflared (`beta-acesso-navegador`), gate PI, homologação e RELEASE-SECURITY.
  3. ChatGPT sem resposta a 7440804418.
- **Próximo comando seguro:** `node tools/mem-guard.mjs`. Se ok, rodar a promoção acima. Nenhuma feature nova até o BETA.
### Atualização 2026-12-05 16:55 UTC (ciclo 118)
- **Homologado:** 7c84cd9, o espelho do Notion sem tokens (`tools/notion-sync.mjs`, iniciado pelo guardião). Regressão 93/93, CI verde, Live Demo 51/51.
- **Tailscale retirado do DOM (decisão final 7440028996):**
  - código: 181ca7d (salas) e a0523b0 (monitor só em loopback);
  - sistema: as duas regras Serve removidas, o servidor do piloto parado e `.cache/tailnet.json` arquivado em `.cache/archive/` e removido;
  - cliente Tailscale e iPhone não foram tocados (decisão do titular).
  - **Validação de a0523b0:** regressão 92/92 e CI verde. A Live Demo e a promoção foram interrompidas pelo reaper de memória do Claude Code; refazer quando houver memória ou autorização.
- **Locais, ainda sem validação completa** (testes direcionados verdes):
  - b8802f8: login por convite;
  - 122d0ca: canal privado de sugestões;
  - 8c9a50a: partida ao vivo só na DOM Arena (7439052752);
  - 2601640: contagem do espelho explica as tarefas substituídas (Muse 7441116017).
- **Próximo:**
  1. Uma validação única de tudo (regressão, push, CI, Live Demo com os passos novos, promoção).
  2. Decisões do titular: túnel do Cloudflare para os convidados (exige instalar o cloudflared), o gate PI e a homologação.
  3. Aguardar a auditoria do ChatGPT (7440804418).
### Atualização 2026-12-05 11:30 UTC (ciclo 117, fechamento parcial)
- **Homologado:** dc333ea. Regressão 90/90, CI verde, Live Demo 51/51, demo privada promovida.
- **Estado do BETA:** `docs/handoff/beta/BETA-STATUS.md` (testado por `tests/beta-status.test.mjs`).
  - Pronto: carreira, cartas (visual por raridade, comparação, batalha na Arena), DOM Arena, saves, amistosos sem prêmio.
  - Laboratório: salas online e servidor autoritativo.
- **Decisões do titular** ("Precisa de você"): onde hospedar o servidor do piloto (`beta-servidor-poc`) e o gate PI. Sem resposta, o BETA sai com o online em laboratório.
- **DOM Mobile:** Tailscale Serve privado ativo; `.cache/tailnet.json` fica fora do Git. Falta o Muse confirmar a leitura pelo aparelho dele.
- **Limitação conhecida:** sensibilidade do motor a diferenças pequenas de força (`motor-stress-temporadas`).
- **Próximo (WIP=1):** responder às decisões do titular se chegarem; clube-ficha ou ux-dedup-nav (P2 seguras); relatório no PR.

### Atualização 2026-12-05 06:45 UTC (ciclo 117: autonomia 100%, BETA no domingo 06/12)
- **Decisão do Claude (autonomia delegada pelo titular): BETA no domingo, 06/12/2026.** O sábado não comporta a validação completa (cerca de 40 min por rodada) mais as frentes abertas.
  - Entrega = a melhor versão jogável, homologada (regressão, CI, Live Demo e demo privada), com as limitações listadas.
  - Publicação em produção continua sujeita à homologação do titular e ao pi-gate (direitos de imagem).
- **Escopo do BETA, em ordem:**
  1. UT online: relógio de apresentação comum (feito) e janela de escolha de tática no relógio do servidor (feito, em validação). Rejoin com teste próprio.
  2. UT LIVE BATTLE: arena 2D ligada aos eventos do motor (feito); visão 3D só na demo privada, com posse de recursos (b2d5fe5).
  3. Carreira: roteiro de 30 min e temporada completa (feitos); stress de várias temporadas (motor-stress-temporadas).
  4. Servidor autoritativo no laboratório (beta-servidor-poc) e checklist do piloto fechado (beta-piloto); nada publicado sem os gates.
  5. Monitor para leigo: camada em linguagem comum e "Precisa de você" completo (ceb088e, 4cc71d8).
- **Homologado nesta rodada:** CI verde de b2d5fe5 (cockpit, mascote, DOP e visão 3D). Em validação: 24d0b62 e seguintes.
- **Triagem do PR #1:** 72 revisões sem ack; 56 cobertas ou superadas (ack), as abertas viraram tarefas (`docs/dev/review-triage.json`).
- **Regras novas na diretriz de autonomia (CLAUDE.md):** edição segura (7433267802) e PC dedicado estilo DBA.
- **Removido do projeto:** página recreativa local e o servidor de extras do monitor (3993f5c), a pedido do titular.

### Atualização 2026-12-05 04:45 UTC (ciclo 116: estabilização, desempenho, reconciliação documental)
- **Homologado (regressão, CI, Live Demo e demo privada):** 7e16fa2. Regressão 83/83, CI verde (run 47472260703), Live Demo 49/49 com 0 erros de página, demo privada promovida (CLAUDE-REVIEW 7431192656).
  - DOM MONITOR 3.6;
  - configurações gráficas Auto / Econômico / Baixo / Médio / Alto;
  - UT online etapa 2: assistir sincronizado + 3º cliente.
- **Em homologação:** 30fa107 + f74f0a5. Regressão 84/84 e CI verdes; Live Demo da promoção em curso.
  - 30fa107: após cada validação verde, abre o DOM Monitor e a demo privada, sem janela duplicada e sem fechar a demo em uso.
  - f74f0a5: a arena não redesenha quadro parado (2D e 3D); a detecção de WebGL roda uma vez por página. Medido no Edge: com a partida pausada, 0 desenhos em 3 s.
- **Medição de presets** (p50/p95/p99, 5 partidas): adiada. A demo aberta ocupava 93,6% da GPU integrada e contaminaria os números. O bench já está pronto (`tests/browser/anim3d-bench.mjs`).
- **Agentes:**
  - Muse: 3/3 vídeos conceituais aprovados em 1ª versão (7431809310); estudo visual KayKit × Quaternius (7431734801).
  - Gemini: parecer de conversores, CC0, 2.5D e Three.js recebido pelo titular e auditado (7431866784). Não repetir a pesquisa.
  - ChatGPT: auditorias 7431920411 (documentação) e 7431964477 (DOM AI Performance Tuning).
- **Decisão pendente do titular** (direitos): modelos da Riot na demo privada.
  - O ChatGPT (7431866784) e o Muse (7431734801) apontam o conflito com o isolamento pedido em 7429847783.
  - Hoje os modelos ficam só na demo privada local, fora do repositório, do `dist/` e da Vercel.
  - O titular decide; até lá, nada de uso público.
- **Incidentes:** ci-e4a5d8b-salas, pipeline-25b5c2c-memoria e monitor-sem-conexao-2143 resolvidos. build-lento-f74f0a5 em investigação (build de ~1 h antes da Live Demo).
- **Próximo (WIP=1):**
  1. concluir a homologação de f74f0a5 e o patch documental;
  2. indicadores das IAs no monitor (7431964477): só dados existentes, N/D quando faltar;
  3. visão 3D: montagem cancelável e posse de recursos no descarte (achados 7431866784), antes de ampliar o catálogo;
  4. medir p50/p95/p99 e 5 partidas por preset com a GPU livre;
  5. PoC de sprites 2.5D com pacotes CC0 de licença conferida;
  6. UT online: janelas de escolha no relógio do servidor e rejoin.

### Atualização 2026-12-05 02:10 UTC (ciclo 115: DOM ANIMATION ENGINE, MONITOR 3.6)
- **Commits:**
  - b5e7219: Live Demo das salas. Corrige o CI de e4a5d8b (47/48).
  - d883254: animação 3D, etapa 1.
  - 114dd16: monitor 3.6.
  - Validação completa de b5e7219 e d883254 em curso.
- **Medido** (`tests/browser/anim3d-bench.mjs`):
  - 2D: 124 FPS, 716 MB.
  - 3D com 10 figuras originais: 94 FPS, 826 MB.
  - 3D com 2 GLB: 98 FPS, 939 MB.
  - 3D com 10 GLB: 84 FPS, 959 MB.
- **Direitos:** modelos da Riot só para uso privado, conforme o IP-INVENTORY. Khada não é automatizado.
- **Próximo:**
  1. validar 114dd16, com navegador em 1366 e 1600;
  2. Gemini: briefing `briefing-monitor36-anim.md` (UX e conversão de modelos);
  3. UT online, etapa 2;
  4. câmera de destaque;
  5. comparação com sprites 2.5D.
### Atualização 2026-12-04 22:10 UTC (ciclo 114, parte 2)
- **HEAD 259ced4, validado:** regressão 79/79, CI verde, Live Demo 49/49, demo privada promovida.
- **Feito:**
  - catálogo Leaguepedia: 557 escudos com URL original; 69 times com escudo atual e 18 com versão antiga. O download está bloqueado pela verificação Cloudflare do CDN, sem contorno.
  - escudos no jogo: 65 (64 lootmarket + Gen.G do Commons).
  - DOM MAP LAB.
  - v1-decisoes e v1-roteiro-30min concluídos.
  - estudo LOLValue: `docs/dev/ARCH-STUDY-LOLVALUE.md`.
  - defer medido.
  - VM homologada no código atual.
  - identidade de mídia endurecida, com BvP e GodV recusados.
- **Decisão do titular pendente:** provedor e conta do servidor oficial do BETA. O PoC técnico está provado localmente, no CI e na VM.
- **Próximo:**
  1. rodada de propostas do Gemini para os próximos itens P2 (clube-ficha, ux-dedup-nav);
  2. moldura do resultado da Arena;
  3. auditoria dos pedidos antigos do titular no PR.

## Como retomar
1. Ler este topo, depois `git log --oneline -10`, `git status` e as revisões pendentes do PR #1 (`node tools/pr-reviews.mjs`).
2. Rodar a regressão offline e, antes de publicar mudança de interface, a Live Demo local.
3. Registrar aqui o commit, os testes realmente executados, as falhas e o próximo passo. Ciclos antigos vão para `docs/history/CHECKPOINT-HISTORY.md`, sem apagar nada.
