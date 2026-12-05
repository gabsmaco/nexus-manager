# NEXUS Manager — checkpoint de continuidade
Atualizado em 2026-12-01. Branch experimental: `v0.4.2-match-engine`. Produção: `main`, https://nexus-manager-sigma.vercel.app. PR #1.

## Resumo operacional (topo — atualizar a cada ciclo)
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
### Atualização 2026-12-04 18:40 UTC (ciclo 114: DOM PROTECTION, Creative Hub, Gemini ativo, DOM MONITOR 3.3, escudos)
- **Commits publicados:**
  - 2d04ecf..ffc8459: DOM PROTECTION P0. Inclui varredura de segredos (árvore e histórico, no CI e no build), anti-tamper, push protection e o tratamento do beco das Salas.
  - 781a21a e 56b30b3: acervo visual. Os 4 ZIPs com SHA-256 estão no Drive, em NEXUS — CREATIVE HUB.
  - 08e34a9: WhatsApp removido por confirmação do titular.
  - 619e09c, 800e4df e 024506b: segunda fonte de escudos (55 exatos); relay multimodal; correções do redesign-03 (Importar save, nomes no card).
  - 34765bb e 7b22234: DOM MONITOR 3.3 e DOM AI FAILOVER.
- **Na worktree, a integrar depois da validação:**
  - d1038d5: o relay usa IPv4 na VM. A NAT não roteia IPv6, e isso causou UND_ERR_CONNECT_TIMEOUT real.
  - f2087c6 e 68b3119: revisão dos 13 escudos aproximados. Gemini e Claude aprovaram 9, que foram baixados; 4 seguem em revisão.
  - 9326a0f: um título por tela, com passo na Live Demo.
  - c294a22: NEXUS FEED na identidade verde e dourada.
- **Gemini:** geração real liberada (nível gratuito confirmado pelo titular). Revisões publicadas: 7419517863, 7419704025 e escudos-01.
- **Próximo:**
  1. validar e integrar a worktree;
  2. converter os 64 escudos;
  3. conferir o saldo duplicado (topo × cabeçalho) no navegador;
  4. moldura do resultado da Arena;
  5. BETA fechado e VM Standby.
### Atualização 2026-12-04 16:05 UTC (ciclo 113: mercado lote 2)
- **e9f3f4f:** filtros de mercado por idade, overall, potencial, taxa, salário, contrato a expirar e ordenação (`market-filters.js`, reaproveitável). Idade só pela data de nascimento e término de contrato só pelo dado real; sem dado, fica de fora do filtro, com rótulo na tela.
- **Validação:** regressão 75/75, Live Demo 48/48 (passo novo), CI verde, demo privada em e9f3f4f.
- **bc0a63c** (redesign passo 2 e capacidade): regressão 74/74, Live Demo 47/47, CI verde.
- **Próximo:** v1-roteiro-30min, VM DOM-HOMOLOG.
### Atualização 2026-12-04 15:10 UTC (ciclo 112: pool de partidas, pesquisa de imagens, redesign 1–2, CI)
- **Commits:**
  - 7f8863c: pesquisa de fontes de imagem (`docs/dev/MEDIA-SOURCES.md`, `tools/wikidata-media.mjs`). Correção achada pelo piloto 01 do Gemini: datas impossíveis deixam de contar como saída documentada.
  - 5192472: pool de workers no servidor de salas.
  - 7454b7b e 7abed2f: redesign, passos 1 e 2. Tokens de valor exato, com renderização idêntica: font-size px de 268 para 178 e cores cruas de 885 para 674.
  - 51b2edb: correção do CI. O git-audit passou a tolerar a falta de `.cache`; o passo de mercado da Live Demo segue a regra IMPRENSA.
- **Validação de 51b2edb:** regressão 74/74, Live Demo 47/47, CI verde, demo privada promovida.
- **Capacidade do servidor de salas, em linha → pool de 4 workers** (`docs/dev/ROOMS-CAPACITY.md`):
  - 10 pares: 159 → 266 partidas/min.
  - 25 pares: 170 → 380 partidas/min.
  - 50 pares: 173 → 409 partidas/min, mediana da partida de 16,6 s para 3,9 s.
  - Zero falhas.
- **Gemini:** cota esgotada (HTTP 429, renova em cerca de 150 h). Sem upgrade pago, pela regra de custo zero. A consolidação da paleta espera o Gemini ou o titular.
- **Próximo:**
  - validar 7abed2f e este ciclo;
  - VM DOM-HOMOLOG;
  - nova varredura lenta de fotos livres;
  - P2 desbloqueadas (mercado lote 2, roteiro de 30 min).
### Atualização 2026-12-04 13:45 UTC (ciclo 111: NEXUS LIVE 3.2, P0 paiN 2027, auditoria do Git)
- **Commits:**
  - 90f0e73, c549774: NEXUS LIVE 3.2. Transmissão contínua via CDP screencast da página que a Live Demo já controla, servida como MJPEG em 127.0.0.1 com token e checagem de Host. Só o último quadro fica em memória, nada é gravado por quadro, e a transmissão só roda com espectador.
    - Sem limite, o screencast **mediu 65 FPS e levou a CPU a 100%**. Agora é limitado na origem a 30, 20 ou 15 FPS com ACK atrasado.
    - Live Demo com transmissão: 46/46 em 420 s.
  - c10a1e1: **P0 paiN 2027**. Novo status IMPRENSA (fonte de confiança declarada pelo titular, mesmo peso da Leaguepedia no elenco inicial) e `roster-projection.js`. A paiN começa com Boal, STEPZ, Namiru, Rabelo e Trymbi ("Tymbri" era o Trymbi do catálogo). Os jogadores saem de LOUD, RED e Shifters sem duplicar; os rumores não movem ninguém.
  - 68e99b0: `tools/git-audit.mjs`, auditoria completa a cada 3 ciclos ou 4 h, com relatório em `docs/dev/GIT-AUDIT.md`.
    - Fila reclassificada (7412540176): elencos 2027, fontes de escudos e regra de playoff passam a ser pesquisa das IAs.
    - "Precisa de você" mantém só os direitos do pacote V12. O painel ganhou a seção "IAs resolvendo".
- **Auditoria:**
  - Redesign: 885 cores e 268 font-size fora dos tokens.
  - Ícones: ok.
  - Retratos de jogadores: 1281/1655.
  - Comissão empregada com foto: 15/29.
  - Escudos com arquivo: 0/262.
  - Elencos Tier 1: 51/56.
- **Próximo:**
  - regressão, Live Demo, CI e promoção deste estado;
  - pesquisa do Gemini (imprensa 2027 de todos os times, fontes de escudos e comissão, regulamentos de playoff);
  - migração de tokens por módulo com o Gemini;
  - pool de workers no servidor de salas;
  - VM DOM-HOMOLOG.
### Atualização 2026-12-04 13:20 UTC (ciclo 110: DOM MONITOR 3.0/3.1 e NEXUS LIVE)
- **Commits:**
  - a0e36d8: servidor de salas com capacidade medida (50 pares, cerca de 170 partidas/min), correção de keep-alive e logs sanitizados.
  - 83f1830, c56bd9c (worktree `wt-monitor3`, integração ff-only depois da promoção de a0e36d8): DOM MONITOR 3.0/3.1, um painel gráfico local em `tools/dom-panel.mjs` e `tools/dom-panel.html`, servido em 127.0.0.1:47620 e aberto numa janela Edge dedicada e maximizada.
- **O que o painel mostra:**
  - status por evidência;
  - **Precisa de você** só com `needsOwner`;
  - progresso por contagem real de tarefas;
  - cards dos 4 agentes com fonte;
  - medidores de CPU, RAM, VM e folga;
  - **NEXUS LIVE**: quadros reais da Live Demo, capturados da página já em uso, sem segunda instância. Só aparece AO VIVO com processo ativo e quadro com menos de 10 s; fora disso mostra regressão, última execução ou espera, rotulados. Amplia para tela cheia e volta com Esc.
- **Fallback:** o console continua disponível como `DOM_MONITOR_CONSOLE.cmd`.
- **Testes:**
  - regressão 68/68 em a0e36d8;
  - `dom-panel` e `dom-monitor` verdes na worktree;
  - captura visual do layout a 1600×900, sem rolagem.
  - A captura de quadros da Live Demo será exercitada na primeira Live Demo depois da integração; a execução em andamento é anterior ao recurso.
### Atualização 2026-12-04 12:30 UTC (ciclos 108–109)
- **Commits:**
  - 061ac92, 836c22a (CI), 4cd021c: elenco-0-dados, com relatório de vagas (51/56 times Tier 1 completos) e coleta de inscritos ausentes sob pedido. Hena, Evi, Bie e Bvoy estão aposentados na Leaguepedia; eXyu não tem página com esse título exato.
  - 4a2f6f5: ferramentas do trailer V4. `DOM_TRAILER_V4_COMPLETO.mp4` foi gravado da build principal, para avaliação privada.
  - 71ef375: elenco-1-janela-ia, a janela da pré-temporada da IA (`ai-window.js`).
  - 912c196: faixa grande de status no DOM MONITOR, pedida pelo titular.
  - 8ef6040: elenco-2-sem-reserva-ia. Sem Reserva IA; adiamento finito; IA×IA com elenco curto é cancelada sem pontos.
- **Testes:** regressão 67/67 e Live Demo 46/46 em 8ef6040. A demo privada foi promovida para 931f381; a promoção de 8ef6040 aguarda o CI.
- **Pendências do titular:**
  - regra dos playoffs no limite de adiamento (hoje só adia);
  - avaliação do trailer;
  - fonte de imagens para escudos e comissão;
  - URLs para rumores-elenco-2027.
- **Próximo (BETA-ACCEL-01, P0):** laboratório Linux DOM-HOMOLOG e beta-servidor-poc, dentro do piso de memória.

### Atualização 2026-12-04 10:45 UTC (ciclos 106–107)
- **Commits:**
  - 7298abb: probabilidades e reciclagem no UT;
  - 0de8032: clique estável na Live Demo;
  - 332124e: replay de amistoso;
  - eaa9315 e cc3b9b4: coletor de imagens da Leaguepedia, bloqueado pela CDN com 403;
  - 9dd3ff8: DOM MONITOR;
  - 4da8088: teaser V3.
- **Testes:** regressão 64/64, Live Demo 44/44.
- **Pendências do titular:**
  - fonte das imagens: arquivos, permissão de acesso à CDN ou mudança da regra do TransferLoL (a Liquipedia foi descartada pelos termos);
  - avaliação da V3;
  - laboratório Linux.
- **O monitor aparece como "Administrador":** a sessão do Claude roda elevada; o UAC não foi alterado.

### Atualização 2026-12-04 08:30 UTC (ciclos 103–105)
- **3ad55f0:** adversário com vaga contrata agente livre real (sem "Reserva IA").
- **1841949:** rumores de imprensa (paiN 2027) no radar, rotulados com fonte.
- **3937ce9:** menu inicial com três modos.
- **Este commit:** UT com química explicada e copa offline com recompensa única.
- **Testes:** regressão 63/63, Live Demo 44/44.
- **Incidente de memória:** a espera da VM foi encerrada pelo sistema; a VM foi salva. Numa rodada, o mem-guard acusou paginação (687/s) e o encadeamento `| tail -1` não respeitou o código de saída. Corrigido: usar o código de saída do mem-guard.

### Atualização 2026-12-04 05:45 UTC (ciclo 102: lote visual antes do teaser)
- **8becdc1:** Salas online no laboratório: transporte HTTP, dois jogadores e backup. Validado na Live Demo com dois navegadores.
- **Determinação do titular (7401299142):**
  - identidade real preservada: escudos, fotos de jogadores e comissão, uniformes;
  - `--pi-neutro` é só alternativa de demonstração;
  - registrada em `CLAUDE.md` e `DECISOES.md`.
- **Lote visual (este commit):**
  - adversários pelo vínculo do save (`clubOf` aceita id ou objeto); a inferência pela lista de elenco foi retirada após a revisão 7401455598, porque não muda nenhum caso (0 duplicados, 0 com `team` nulo);
  - elencos incompletos (ex.: paiN 3/5) cobrem a vaga com agente livre real (`E.coverVacancies`, tarefa `adversario-incompleto` feita): nenhum "Reserva IA" em campo;
  - fotos da comissão com evidência de identidade (31, inclusive Tockers);
  - escudo provisório rotulado só onde falta arquivo, com a sigla e cor coerente, e o mesmo escudo no card VS;
  - ação principal honesta com escalação incompleta;
  - menu cabe em 1280 px;
  - auditoria de todos os registros em `docs/dev/VISUAL-AUDIT.md`.
- **Escudos reais:** os 212 caminhos `logos/*.webp` estão preservados e são exibidos automaticamente, mas não existe nenhum arquivo. Tarefa `escudos-acervo`, bloqueada pelo titular.
- **Elenco da paiN 2027 (pedido do titular):**
  - a API da Leaguepedia registra só a saída do Rabelo da LOUD, em 2026-12-02;
  - tarefa `rumores-elenco-2027`: categoria "notícia de imprensa" para relatos do Luis Showtana, que o titular declarou fonte confiável.
- **Testes:** regressão 60/60, `visual-audit.test.mjs` ok, Live Demo 40/40.
- **Próximo:**
  - teaser privado `DOM_TEASER_BETA` e imagem `DOM_RECURSOS_BETA` na Área de Trabalho, com `tools/teaser.mjs` e `tools/feature-poster.mjs`;
  - depois: VM (`lab-vm start/node/deploy`), `rumores-elenco-2027` e `escudos-acervo`, quando o titular fornecer o acervo.
### Atualização 2026-12-04 05:30 UTC (ciclos 100–101, laboratório Linux e servidor de salas)
- **Automação:** o `/goal` do titular está ativo. O loop d41310d2 foi cancelado, então existe **uma única automação**.
- **65f0e6b:** servidor autoritativo de salas (PoC, `server/rooms-server.mjs`), sem dependências.
  - Usa `node:http` e `node:sqlite` e as mesmas transições puras de `ut-contracts.js`.
  - Escuta só em 127.0.0.1.
- **308b1a6:** servidor v2, com as correções da revisão técnica independente do Gemini (DOM-SERVER-REVIEW-01, relay 7400514809).
  - **P0 corrigido:** partida após a expiração.
  - Convite antigo deixa de dar acesso.
  - A expiração passa a ser gravada no banco.
  - Seed derivada por HMAC.
  - Entrada tipada e 413 único.
  - Esquema v2 com migração idempotente.
  - PIN de teste, logout e limite de taxa.
  - Reconexão (`/api/me/rooms`) e sincronização incremental (`?sinceRev`).
- **e70670c:** `clubOf(s,p)` faz o motor respeitar `career.ownership`; antes, um jogador transferido ainda contava para o clube antigo. Também corrige um estado inválido na fila, que derrubou a regressão do CI em 65f0e6b.
- **945cda3:** `tools/lab-vm.mjs` provisiona a VM DOM-HOMOLOG.
  - Usa o VirtualBox 7.2 já instalado.
  - Ubuntu 24.04.3 com o hash fixado.
  - Rede NAT, encaminhamentos só em 127.0.0.1 e SSH só por chave.
  - Toca só essa VM.
  - **Situação: a ISO está baixando.** A VM ainda **não está comprovadamente criada**.
- **Laboratório Linux no CI:** o job `rooms-lab` (ubuntu-latest, Node 24) passou em 65f0e6b, e70670c e 308b1a6.
- **Pendentes:**
  - criar a VM e rodar `deploy`;
  - ligar `ui-rooms.js` ao servidor com transporte HTTP;
  - `elenco-0-dados`: o snapshot na criação de carreira;
  - `elenco-1` e `elenco-2`, com a remoção do Reserva IA;
  - replay do amistoso;
  - capturas limpas.
### Atualização 2026-12-04 02:30 UTC (ciclos 98–99, DOM-REDESIGN-01 e Salas)
- **8edceff:** correções rápidas do Gemini (7397934619), cada uma conferida no navegador antes:
  - a nav horizontal não cobre mais o topbar ao rolar;
  - "Selva" no draft;
  - monograma de 3 letras maiúsculas na Arena;
  - `--text-dim` AA.
  - Rejeitado após medir: contraste do rodapé (8,28:1).
- **2ce9fd5:** tela **Salas** (lobby + 7 estados) sobre ut-contracts v1.
  - Sem servidor, diz que o servidor não está configurado.
  - `?salas=local` é um teste local rotulado "não é multiplayer".
  - Os botões de teste só existem no transporte local.
  - Teste `rooms-ui.test.mjs` cobre o pedido 7398756199.
  - **Replay do amistoso na Arena ainda não ligado** (`arena-replay-amistoso`).
- **STORE-V2 (7398010695):** não reescrever agora, com gatilho objetivo na fila (`store-v2`). O Muse concorda, com ressalva: o gatilho depende do executor de replay de traces.
- **Pareceres DOM-REDESIGN-01:** Gemini 7397934619, Muse 7398544931.
  - Os dois apontam a nav cortada em 1280×720. O próximo passo é o menu unificado de 3 modos sem corte (resto de `beta-menu-lobby`).
  - Réplica cruzada e veredito do ChatGPT pendentes.
- **Regra (7398768339):** só o Muse deixou de ser dependência bloqueante. ChatGPT e Gemini continuam com consulta obrigatória nas decisões relevantes.
- **Testes:** regressão 54/54, Live Demo 38/38 (2026-12-04T02-15-04), `rooms-ui` ok.
- **Achados do Muse a tratar:**
  - rótulo do manifesto da captura 06;
  - pacote de capturas versionado contra o pedido 7392905479;
  - "responsividade feita" contra o corte do menu.
### Atualização 2026-12-04 00:45 UTC (ciclos 95–97, BETA-DECISION-01 e BETA-2012)
- **BETA-DECISION-01 concluído.**
  - **Pareceres reais dos quatro agentes:**
    - ChatGPT: 7396407303 e anteriores;
    - Claude: 7396483453;
    - Gemini: 7396500480, por relay com SHA-256;
    - Muse: 7396681001, não foi Fase 1 pura (declarado por ele).
  - **Síntese:** 7396711439.
  - **VEREDITO FINAL do ChatGPT (7396740069):** plano técnico aprovado, **publicação não autorizada**.
    - Motor comum e servidor autoritativo.
    - Multiplayer real por salas públicas e privadas com convite.
    - Amistosos sem economia.
    - Gates PI e RELEASE-SECURITY também para beta fechado.
- **Meta oficial do titular: 20/12/2026** (7396777996). Rodada BETA-2012:
  - **Briefing:** 55fdeb9.
  - **Claude (7396821993):** otimista 18 a 20/12, base 27/12 a 03/01, adverso janeiro; depende de decisões do titular até 05/12.
  - **Gemini:** 7396834966.
  - **Muse:** pendente.
  - **Próximo passo:** síntese e veredito do ChatGPT.
- **Decisões pendentes do titular:**
  - provedor gratuito e conta;
  - beta fechado ou público;
  - identidade e recuperação de conta;
  - nome do modo e política de ativos;
  - política de reset dos dados do beta.
- **P0 do store (7396389683):**
  - aa2a607: revisão {seq, writer}, verificação pós-gravação, recusa de escrita cega, `setIfNewer` com confirmação, avisos honestos. É detecção, não CAS atômico.
  - fba4204: teste de conflito com falha de cópia.
- **Playoffs na Central e no calendário:** 672ca34.
- **Protocolo v2.2:** 7cc3e85.
- **ut-contratos:**
  - `ut-contracts.js`: card, squad, snapshot imutável com hash, máquina de estados da sala (pública ou privada, código, convite, recusa, saída, expiração, pronto, partida única idempotente), `memoryRooms`;
  - `E.squadMatch`: o mesmo `match()` da carreira, para dois squads, determinístico por seed.
  - Teste: `tests/ut-contracts.test.mjs`.
- **Testes:**
  - regressão 50/50 (exit 0);
  - Live Demo 37/37 em aa2a607;
  - Live Demo em execução para o commit dos contratos.
- **Próximo:**
  1. batalha contra a IA no motor comum;
  2. menu inicial unificado;
  3. `v1-temporada`;
  4. prova de conceito do servidor, quando houver provedor.
- **CHATGPT-REVIEW 7396715948 (canal local do Muse):** impedimento registrado em 7396802743. Não há canal local suportado; não automatizo a conta de terceiro.

### Atualização 2026-12-03 22:45 UTC (ciclos 91–94, HEAD 78b3022)
- **Integração dos quatro agentes: PARCIAL.**
  - **Leitor de revisões:** inclui GEMINI-REVIEW e MUSE-REVIEW (7105ec3).
  - **Protocolo:** em `docs/handoff/DECISOES.md` (39c2cae).
  - **Instruções comuns:** `docs/handoff/AGENTES.md`, v1 em 0cf359e e v2 em 14498df, a partir do parecer cruzado do Gemini.
  - **Filtro antes de publicar:** `tools/pr-post.mjs` bloqueia tokens, chaves, e-mail e telefone.
- **Gemini:** isolamento demonstrado com autorização do titular.
  - **Configuração:** regra restrita em `~/.gemini/antigravity-cli/settings.json`, com cópia `.bak-dom`; sempre em modo plano, com sandbox.
  - **Verificações:** `GEMINI.md` carregado; isca externa negada; escrita efetiva negada (workspace inalterado); comando negado.
  - **Pareceres:** GEMINI-REVIEW 7392904430 (UT-01) e 7393455512 (PROT-01), publicados por relay com procedência e SHA-256.
- **Falta para homologar:** pareceres do ChatGPT e do Muse sobre a v2 (14498df).
  - O Claude não vê nem altera a configuração desses agentes; isso é com o titular.
- **store-abas feito (78b3022):**
  - duas abas no mesmo save não perdem progresso: o save da aba desatualizada é recusado, o progresso dela vai para uma vaga única de cópia e o jogador é avisado;
  - espelho `setIfNewer`; meta com hash e autor, para detectar save rasgado; cópias em fila.
- **Demo privada promovida para df8cbf0.**
  - O gate barrou 39c2cae (33/34) e funcionou como deveria.
  - O clique da Live Demo passou a conferir o alvo no ponto final.
- **Testes:** regressão 48/48 (exit 0), Live Demo 35/35 (exit 0), `pr-post` e `pr-reviews`.
- **Próximo:**
  - promover a demo depois do CI de 78b3022;
  - `backup-externo`;
  - pareceres pendentes dos agentes;
  - Session Trace e auditoria histórica.

### Atualização 2026-12-03 21:05 UTC (ciclos 79–90)
- **Demo privada no ar** (7b9587b, `docs/dev/PRIVATE-DEMO.md`):
  - atalho "DOM Esports Manager - Demo" na Área de Trabalho;
  - promovida em d91ceed e depois em 4474e7d, só com regressão, Live Demo da mesma árvore e CI verdes;
  - a próxima promoção leva as correções de UT, Arena e Central (de8cdc7, 14784fa, 13ab8c9) após o CI.
- **Feedback real do titular atendido:**
  - busca instantânea e filtro de agentes livres no Mercado (18fbab7);
  - escolha explícita de clube com ficha, sem gravar nada antes de confirmar (ed532e0); o mesmo seletor pelas Configurações, com cancelar (4474e7d);
  - carta revelada do UT abre a ficha (de8cdc7);
  - destaque de evolução coerente (13ab8c9).
- **Saves (auditoria DBA 7388390662):** cópia confirmada antes de reiniciar ou importar; restaurar não expulsa o alvo; seq monotônico; cópias verificadas por tamanho e checksum (f8b237f). Pendente: `store-abas`, depois `backup-externo`.
- **CI intermitente da Arena:** causa encontrada com evidência. O clique caía a 1 px de um marcador de 6 px. Agora um clique a até 8 px do centro escolhe o marcador mais próximo, sem nova tentativa no teste (14784fa).
- **Arena:** `scoreAt` com parser único e inibidores atuais × histórico (6a0e07a); `jumpTo` puro (eafb826).
- **Tokens e acessibilidade:** contraste WCAG testado, foco global; visual-diff com relógio fixo e ruído limitado (7ba4a43, fc72a62).
- **Decisões do titular, registradas no ROADMAP:** UT é pilar e destaque, 100% online no produto final; sem datas; Universo DOM adiado; desafios semanais aprovados.
- **Gemini/Antigravity:** só capacidades validadas (CLI 1.5.23, tem `--mode plan` e `--sandbox`). Nenhuma pesquisa automatizada até o isolamento ser demonstrado (`gemini-piloto`).
- **Testes:** regressão 47/47 (exit 0) e Live Demo 34/34 (exit 0) no HEAD 13ab8c9.
- **Próximo (WIP=1):** `store-abas`, depois o lote 2 de filtros do Mercado e a ficha de clube reutilizável.

### Atualização 2026-12-03 16:45 UTC (ciclos 75–78)
- **WhatsApp suspenso (7384690065).** Incidente P0 (7384649453): o terminal da ponte imprimiu um objeto de sessão Signal com nomes de campos de chaves. O titular encerrou a ponte e desvinculou o aparelho. Tarefas `wpp-p0-logs`, `wpp-dba` e `wpp-visao` estão bloqueadas na fila. Não reconectar, não reusar a sessão, não gerar QR, não apagar a fila nem a sessão. Na retomada, começar pelo P0 (sanitizar stdout/stderr do filho por allowlist).
- **Arena V5:** linha do tempo com marcadores de eventos reais e salto determinístico (718dc14, a906bb7).
- **Fila:** verificação prévia (`node tools/dev-queue.mjs check`) no `regress.mjs` e no CI, com falha em cerca de 0,1 s antes dos testes; gravação validada e atômica.
- **Autonomia (7384744980):** seguir a fila sem esperar "prossiga". Próximo: placar da Arena V5 e depois `boot-shell` (P1).

### Atualização 2026-12-03 15:40 UTC (ciclos 73–74)
- **WhatsApp:** formatador (9f3eb8a); escopo com TTL de 30 min, ID do repositório e paginação sem lista parcial (0f7b851); linguagem sem "marcos" (5123c85); `getMessage` para os pedidos de reenvio do celular (9d338d8); Fast com ritmo adaptativo e comandos locais /status /progresso /testes (ae93721). Ponte em execução ainda no código antigo: o titular precisa reiniciar.
- **Responsividade concluída** (9b8caf7): Live Demo `--viewport` com 360/390 em 28/28 e 1366@125%/padrão em 29/29, 0 vazamentos. Regressão offline 41/41 (14:42).
- **Próximo:** wpp-entrega-estados; redesign e Arena V5 intercalados.

### Estado atual consolidado (2026-12-03 14:35 UTC; os itens abaixo dele são histórico)
- **WhatsApp:**
  - **etapa 1** (pareamento local) e **etapa 2** (canal issue #2 ponta a ponta, teste manual real) estão **homologadas** (7368552659, 7381143939);
  - sessão repareada às 13:48 UTC depois de "Bad MAC" pós-500;
  - token fine-grained só deste repositório, com Issues RW;
  - failover rápido para o Claude (707e61c) substitui a espera fixa de 65 min;
  - avisos de marcos prontos e desligados (`--notify`, be182d7);
  - automação horária e avisos **não** homologados.
- **Fila WPP restante:** `wpp-fast`, `wpp-escopo-ttl`, `wpp-dba` e `wpp-visao`, intercalados com o jogo (7381365200).
- **Jogo:** responsividade retomada. Há uma ferramenta de auditoria (82fa881), com 0 barras horizontais em 91 combinações; falta cobrir subpainéis. Depois vêm o redesign e a Arena V5.
- **Gates:**
  - **RELEASE-SECURITY e PI:** seguem bloqueando merge e divulgação;
  - **decisões do titular pendentes:** origem dos retratos e escudos; acesso público à produção.
- HEAD real: conferir com `git rev-parse HEAD` (o ciclo 39 termina no commit de documentação); árvore limpa.
- **Monitor e ponte** (950b915):
  - DOM Development Monitor local, somente leitura (`node tools/monitor/server.mjs`, `docs/ops/MONITOR.md`). O painel iPhone/Tailscale foi **cancelado** pelo titular (7366731054): o WhatsApp é o canal móvel único. Na fila, o item está como `substituido`, sem remover componentes.
  - Peneiras (524b962): talentos fictícios rotulados no Elenco (olheiros, vagas, partidas-teste, parecer, shortlist, convite, base com potencial revelado aos poucos), migração `s.trials`. Promoção ao elenco principal é a próxima etapa (o motor só joga atletas do catálogo).
  - DOM Turbo (07b7903): fila `docs/dev/queue.json` (`node tools/dev-queue.mjs next`), histórico de testes e relatório a cada 3 ciclos. 
  - **Ciclo 69: etapa 1 do WhatsApp concluída (c0043d4).** O titular pareou; a mensagem de teste no chat próprio entrou na fila e a resposta foi entregue. Correção: LID próprio aprendido depois do `open`. Etapa 2 (canal) depende do token estreito. Próximo: responsividade global.
  - **Ciclo 68 (1c01e01):** ajustes WPP de 7368164796: identidade por geração de socket, destino só no chat do titular (`senderPn` não prova), voo único, trava de instância, escopo do token verificado. Pareamento local (sem canal) e canal ponta a ponta separados. **Aguardando auditoria do HEAD 1c01e01** para liberar a etapa 1.
  - **Ciclo 67:** inventário de PI gerado (6d11f89; retratos V12 e escudos sem proveniência documentada); pacote de continuidade `docs/handoff` com backup `git bundle` restaurado e testado; negócio registrado no ROADMAP. **Fila sem tarefa segura:** o resto depende da auditoria do gate WPP ou de decisões do titular.
  - **Gate jurídico/PI (P1 transversal, 1ce76e4):** a política oficial da Riot veda criar jogos com PI da Riot; o jogo usa retratos e nomes de campeões. Playbook privado em `docs/business/RIOT-PLAYBOOK.md`. **Decisão do titular pendente:** avaliar com orientação jurídica a suspensão do acesso público à produção. Claude não altera a produção, não contata terceiros e não publica nada.
  - **WhatsApp (prioridade absoluta do titular).** Estado em 2026-12-03, ciclo 66: gate pré-pareamento resolvido no código (b5eaf83), aguardando auditoria; pareamento BLOQUEADO até a liberação. Leitura de revisões corrigida (8 revisões dos ciclos 62–64 tinham sido perdidas por `since=` manual). QR aberto automaticamente numa página local única (e9abb17).
    - **Feito por Claude:** núcleo defensivo, fila e CLI (5c5d31f); dependências instaladas (b7af535); número cifrado com DPAPI, `--run` isolado e protocolo do canal (1177f0c); issue privada #2 criada; diagnóstico das reconexões sem QR (25ba913).
    - **Executado pelo titular, localmente** (relatado em 7366658454): `--set-owner` OK, `--selftest` OK duas vezes, `bridge.test` OK. O `--run` reconectou em 2/4/8/16 s **sem QR**, num terminal elevado. Execução local relatada não é homologação.
    - **Causa provável (estática):** versão do WhatsApp Web embutida no Baileys desatualizada (recusa 405 antes do QR). Corrigido com a versão web atual em tempo de execução, classificação sanitizada em `.cache/bridge-diag.json`, parada segura, regra do 9º dígito BR (evitava apagar a sessão do próprio titular) e recusa de terminal elevado.
    - **Bloqueio restante:** liberação do gate em auditoria (7367463740); só depois, o teste consentido do titular, num terminal sem administrador. O canal usa só um token fine-grained opcional (`--set-channel-token`). Claude não faz conexão real; Defender inalterado; sem WSL/Sandbox.
    - **Próximo permitido enquanto o gate estiver pendente:** pacote de continuidade `docs/handoff` (7367434558).
    - **Não confirmado:** pareamento e comunicação ChatGPT↔WhatsApp. Sincronização da fila com a issue #2 pronta e testada com API simulada (a847060; `--run --channel`); `--dry` contra a issue real funcionou, sem postar. Sessão extraída e testada com socket falso, aceitando o chat próprio por LID e mensagens `append` sem histórico (8b3f09d).
    - **Depois da homologação:** responsividade global, depois redesign com o acervo local `docs/design/referencias` (210 arquivos, ignorado pelo Git, fora do build; `auditoria-hardware` excluída da consulta). Arena V5 e demais módulos esperam.
- **Ambiente de desenvolvimento** (a391a69, f28b39a):
  - mem-guard com piso de 1 GB disponível (autorizado), paginação sustentada e `--wait`; a Live Demo pausa entre passos;
  - `tools/regress.mjs --cached`: reaproveita só se nenhum código ou dado mudou; frio 134 s;
  - `docs/dev/INDEX.md` gerado por `tools/dev-index.mjs`; ao retomar, ler este índice antes do código.

  Cache ou journal no jogo só se um gargalo for medido.
- **P1 integridade competitiva**: 5fe8267, CBLOL só com participantes documentados (league-base.js); o caso Juventus Gaming White foi reproduzido e corrigido. Auditoria de integridade em 8642eb5 (0 erros, 4 conflitos e 3 equipes a verificar na fonte). Coletor de inscrições por evento em 246c770; pedido 1 (CBLOL 2026/2027, CD 2026, CELOL Série A 2026) enviado ao CI. Coleta concluída (df1d641) e cruzada em 84a3195. CBLOL 2026 corrigido para 8 equipes, porque 4 eram convidadas de showmatch. 2027 fica PENDENTE (promoção sem resultado). Comissão revisada (58e89b2): histórico documentado mantido; ComaRoX e 2 possíveis duplicidades sinalizados para revisão na fonte. Tier derivado só do lineup (b902b61), então Docta passa a Tier 2. Tier 1 de LCK, LPL, LEC, LCS e LCP documentados em de4822a (pedido 2). Internacionais 2026 (participação documentada, sem seeds nem formatos inventados) em decfd5b. Organização e status das equipes coletados (8073ac6); vínculos de Academy documentados em cae134b (T1, Nongshim, MVK; as Academy brasileiras ficam sem organização documentada e sem vínculo). Academy no Elenco em 6269076 (chamar e devolver, regra sem taxa rotulada como simulada, migração `s.academy`). Próximo da P1: peneiras com talentos fictícios rotulados; depois o piloto V5 da Arena. Checklist Dev/DBA permanente em `docs/ENGINEERING-CHECKLIST.md`. Narrativas pós-aposentadoria no ROADMAP.
- **V5 (foco LoL)**: piloto Complexo feito em d8dda5a. Ilha original, arena octogonal de esports, malha viária, 11 estilos de prédio, marcadores, chuva. ui-perf 764 → 738 ms, heap 14,5 → 12,1 MB. Referências abertas em `docs/v5/V5-REFERENCIAS.md`. Próximo: piloto Arena (estudar `05-arena`, `02-lol-broadcast` e combate Tencent antes). Rollback do campus: `localStorage dom-campus-v4=1`.
- **P1 COMISSÃO SÓ REAL** (CHATGPT-REVIEW 7361781529, feito em e6cf8e5): sem candidatos nem nomes gerados na carreira; só a base real. Vagas sem elegíveis ficam abertas. Saves antigos: fictícios viram legado sem salário nem efeito, removidos pelo usuário sem custo. Pendente: ampliar a coleta (outras regiões e funções) e verificar vínculos e livres por fontes.
- **GATE RELEASE-SECURITY** (CHATGPT-REVIEW 7360717918): nada público (divulgação, landing, beta, merge) antes de login e anti-cheat no navegador e no desktop. Ver `docs/security/RELEASE-SECURITY.md`.
- **Divulgação no X** (CHATGPT-REVIEW 7360687779): kit preparado em `docs/marketing/`. Não publicar nem criar contas; o responsável cria e controla a conta.
- **Ciclo 39** (CHATGPT-REVIEW 7360528297 e 7360569773):
  - O responsável escreveu: "O design está super aprovado". **A identidade V4 está aprovada e a fase de reformulação encerrada.** Isso não é homologação funcional nem autoriza merge.
  - Prioridade agora: profundidade funcional.
  - Pedido novo: comissão técnica real e mercado de profissionais, em 6 etapas registradas no ROADMAP.
  - **Etapa 1 feita** (492e661): `staff-base.js` com fatos separados de gameplay.
    - Situações de vínculo: EMPREGADO, LIVRE_CONFIRMADO, DESCONHECIDO, APOSENTADO e RUMOR.
    - `validate()` barra vínculos simultâneos, situação sem fonte e salário real importado.
    - Atributos 1–100 simulados, com nível de confiança.
    - `staff-data.js` está vazio, e `tests/staff-base.test.mjs` está no CI.
  - Testes: regressão 21/21.
  - **Etapa 2 feita** (ee423ba): `tools/sync-staff.mjs` + `tools/staff-sync-lib.mjs` + `tests/staff-sync.test.mjs`.
    - O workflow `staff-cblol.yml` é disparado por `staff-request.json`; o pedido 1 foi enviado em bc728a9.
    - Vínculo aberto vira EMPREGADO com `verified:false`; sem vínculo, DESCONHECIDO (nunca livre).
    - `reviewed` prevalece sobre a coleta.
  - Testes: regressão 22/22.
  - **Próximo:**
    1. Pedidos 1–2 falharam no Cargo (OR e LIKE em campo de lista); corrigido com consulta por time. Pedido 3 coletou o lote 1 (48 pessoas: 11 empregadas, 37 desconhecidas, 0 problemas). Atributos recalibrados (c81beb9). Pedidos 4 e 5 completaram os 12 times: 107 pessoas (29 empregadas não verificadas, 78 desconhecidas), 0 problemas (63217fe).
    2. **Etapa 3 feita** (9b7d4d5): tela Comissão técnica (base real com filtros, perfil e comparação; comissão fictícia contratável). Regressão 22/22, Live Demo 25/25, Central 764 ms.
    3. **Etapa 4 feita** (a6be718): propostas a profissionais reais só na carreira (livres confirmados direto; empregados com liberação fictícia ao clube; desconhecidos nunca), contraproposta, recusa com espera de 7 dias, contratação atômica via `E.staffInstall`, renovação e interesse rival fictício. Regressão 23/23, Live Demo 26/26.
    4. **Etapa 5 feita** (9a282a8): treino delegado decidido pelo treinador real contratado (limiares pelo nível simulado; sem treinador, nada muda). **Etapa 6 feita** (4cfe885): promover jogador do elenco com 100+ jogos a treinador de desenvolvimento, sem rescisão. Regressão 23/23, Live Demo 27/27.
    5. Próximo: IA contratando comissão real, ampliar a coleta (outras regiões e funções), verificar vínculos e livres por fontes.
- **Ciclo 38:**
  - **Patrocínios V4** (adbbee9): palco com reputação, receita, recebido e propostas abertas; contratos e propostas na paleta noturna. ui-perf: 640 → 649 ms.
  - **UT V4** (9c6e776): abas e botões dourados, hero, números, painéis e mapa da squad na paleta noturna. ui-perf: 727 → 738 ms.
  - Com isso, **todos os módulos da lista do review 7357995325 estão no padrão V4**: Central, shell, pré-jogo, Elenco, Mercado, Mensagens, Complexo, Temporada, draft, partida, Arena, Patrocínios e UT.
  - Testes: regressão 20/20, build, Live Demo `--ci` 24/24.
  - **Próximo:**
    1. Opção **Nova carreira 2027** (oferecida, nunca forçada; backup antes).
    2. Centralizar o mapa da Arena.
    3. Telas ainda não revisadas: Simulação (staff) e Configurações.
- **Ciclo 37:**
  - **Draft, ao vivo, pós-jogo e DOM Arena na paleta V4** (e010e2f). Só CSS.
  - Corrigidos dois estouros horizontais no celular: bans do draft (152 px) e placar da Arena (27 px).
  - A dedicatória "Dedicada ao DOM" foi mantida.
  - ui-perf pickban: 672 → 680 ms, heap 14,5 → 14,6 MB.
  - Testes: regressão 20/20, build, Live Demo `--ci` 24/24.
  - **Próximo:**
    1. Patrocínios V4.
    2. UT V4.
    3. Nova carreira 2027.
    4. Centralizar o mapa da Arena na coluna do desktop: há espaço vazio à direita do mapa; já existia antes.
- **Ciclo 36:**
  - **Complexo V4** (5bbcdc5): moldura noturna em volta do mapa em pixel art, que ficou intacto. ui-perf: utilizável 698 → 692 ms, heap igual.
  - **Temporada V4** (aa9e96d): `ui-league.js`/`ui-league.css` com palco, classificação com linha de playoffs, próximas rodadas, playoffs, resultados e histórico. O CTA leva ao fluxo único (pickban). ui-perf: utilizável 643 → 673 ms (+4,6%), heap igual, essenciais +3,3 KB gzip.
  - Testes: regressão 20/20, build, Live Demo `--ci` 24/24 após cada um. Medições com 5 execuções.
  - **Próximo:**
    1. Draft/Arena V4: pré-jogo já feito; faltam o draft e a DOM Arena.
    2. Patrocínios.
    3. UT.
    4. Nova carreira 2027.
- **Ciclo 35:**
  - **Mensagens V4** (c1c16c8): palco com não lidas, decisões pendentes, promessas e total; painéis na paleta noturna; mesmos controles.
  - ui-perf inbox, clássico → V4, 5 execuções: utilizável 645 → 667 ms, heap 14,6 → 14,7 MB. Uma primeira leitura de 3 execuções (+23%) foi investigada e era ruído.
  - Testes: regressão 20/20, build, Live Demo `--ci` 24/24.
  - **Próximo:**
    1. Complexo V4.
    2. Depois Temporada, Draft/Arena, Patrocínios e UT.
    3. Nova carreira 2027.
    4. No benchmark, usar 5 execuções sempre que a variação passar de 10%.
- **Ciclo 34:**
  - **Mercado V4** (25fac0e): `ui-market.js`/`ui-market.css`, com os mesmos controles.
    - Coluna lateral com o **Radar CBLOL 2027** (dados reais rotulados como não verificados, com link da fonte, sem efeito na carreira) e as movimentações fictícias das equipes IA.
    - `roster-data.js` e `roster-base.js` passam a carregar no app.
    - ui-perf market, clássico → V4: utilizável +3%, heap +8,6%, essenciais +7,5 KB gzip.
  - **Retratos com lazy-load** (390fc7e): no Mercado, as fotos caem de 52 para 27 arquivos (521 → 266 KB) e o tempo até usar de 828 para 754 ms. O contador de nós do CDP subiu de 4.556 para 5.305; vigiar.
  - Testes: regressão 20/20, build, Live Demo `--ci` 24/24 (após cada commit).
  - **Próximo:**
    1. Mensagens V4.
    2. Depois Complexo, Temporada, Draft/Arena, Patrocínios e UT.
    3. Opção Nova carreira 2027, oferecida e nunca forçada.
- **Ciclo 33:**
  - **Elenco V4** (2e8c325): `ui-roster.js`/`ui-roster.css`, com os mesmos controles e IDs.
  - ui-perf, clássico → V4:

    | Métrica | Clássico | V4 |
    |---|---|---|
    | Utilizável | 744 ms | 668 ms |
    | Heap | 12,8 MB | 14,5 MB (+13%, perto do limite de 15%; vigiar) |
    | Essenciais | — | +3,7 KB gzip |
    | Fluidez | 144 fps | 144 fps |

  - **Elencos CBLOL 2027:** os 12 times de referência foram coletados (pedidos 1 a 4), somando 32 entradas, todas NÃO VERIFICADO e nenhuma promovida. A próxima coleta só reinicia o ciclo se `roster-request.json` mudar.
  - Testes: regressão 20/20, build, Live Demo `--ci` 24/24.
  - **Próximo:**
    1. Mercado V4.
    2. Mensagens, Complexo, Temporada, Draft/Arena, Patrocínios e UT.
    3. Revisar anúncios oficiais antes de qualquer promoção a CONFIRMADO.
    4. Criar a tela de "Novidades do mercado" (feed dos não verificados, rotulados) e a opção Nova carreira 2027.
- **Ciclo 32** (CHATGPT-REVIEW 7357995325):
  - Feedback do responsável: "mudou o menu inicial, mas as outras abas continuam a mesma coisa. Tá bem legal, só precisa ajustar os jogadores, tá colado no simular." A Central V4 está aprovada; a direção é expandir para os demais módulos sem novos protótipos e sem pedir aprovação a cada ajuste menor.
  - **Sobreposição corrigida** (16a57d0): retratos limitados à própria área e botões Jogar/Simular contidos na coluna. Verificado com 5/5 e com vagas, a 1366, 1920 e 390.
  - A Live Demo agora faz hit-test real de Jogar, Simular e das notícias.
  - **Elencos CBLOL 2027:** a coleta corrigida (campo "Date Sort") rodou em 3 lotes e cobriu 10 dos 12 times. São 23 entradas, todas NÃO VERIFICADO e quase todas saídas; nenhuma foi promovida. O pedido 4, com os 2 últimos times, foi enviado.
  - Testes: regressão 20/20, build, Live Demo `--ci` 24/24.
  - **Próximo** (ordem do review):
    1. Elenco no padrão V4, com layout próprio.
    2. Mercado.
    3. Mensagens.
    4. Complexo.
    5. Temporada.
    6. Draft/Arena.
    7. Patrocínios.
    8. UT.

    Em paralelo, revisar os anúncios oficiais para promover entradas confirmadas.
- **Ciclo 31:**
  - **Shell V4** (62acb9a): navegação horizontal fixa sob a barra superior, com os mesmos botões `#nav`; "Compactar" deixa só os ícones; dedicatória ao DOM no rodapé. ui-perf da Central: utilizável 891 ms, heap 12,5 MB, interação 39,3 ms, essenciais 637,5 KB gzip.
  - **Pré-jogo V4** (2f72a68): palco noturno, duelo de escudos e cartões de lane.
  - Testes: regressão 19/19, build, Live Demo `--ci` 24/24 (após cada etapa), capturas a 1366 e 390 sem estouro.
  - **Coletor de elencos CBLOL** (bc5351d, 547368f): `tools/sync-rosters.mjs` (Node) com a biblioteca pura `tools/roster-sync-lib.mjs` e `tests/roster-sync.test.mjs`. Workflow `rosters-cblol.yml`: cada commit que altera `roster-request.json` na branch experimental pede **um** lote. O disparo manual só funciona quando o workflow estiver na main. Tudo entra como NÃO VERIFICADO; promoção só por revisão com o anúncio oficial. Pedido 1 enviado em 547368f; conferir o resultado do run e o `roster-data.js` gerado pelo bot.
  - **Próximo:**
    1. Revisar o lote coletado; novos pedidos para os times seguintes, um por vez.
    2. V4 nas telas de Elenco e Mercado, estudando as referências 07, 09–13 e 15–20 por módulo.
    3. Medir o RSS do navegador, lacuna registrada.
- Últimos comentários tratados: CHATGPT-REVIEW 7356587060 (**direção V4 APROVADA** pelo responsável; desempenho obrigatório) e 7356655205 (save de teste descartável; elencos 2027 confirmados).
- **Ciclo 30:**
  - **Central V4 integrada ao app** (c4e1ba5). Com `tests/bench/ui-perf.mjs`, V3 → V4: utilizável 898 → 915 ms (+1,9%), heap 14,6 → 12,5 MB, nós de DOM 3.201 → 3.019, interação 74,8 → 42,5 ms, 144 fps sem quadros lentos, essenciais +4,2 KB gzip. Dentro do orçamento (ver ROADMAP).
  - `roster-base.js` (base de elencos versionada, vazia, sem dados inventados) com `tests/rosters.test.mjs`. Ainda não entra em `index.html`/build, porque nenhuma tela o usa; entra junto com a opção Nova carreira 2027.
- **Testes do ciclo 30:** regressão 18/18 (antes do teste de elencos) e `tests/rosters.test.mjs`; build; Live Demo `--ci` 24/24; capturas a 1366 e 390 sem estouro.
- Ciclo 29: corrigida a falha intermitente do CI live-demo (passo Armazenamento, elemento desanexado por re-render assíncrono), em c047f72; local `--ci` 24/24.
- Ciclo 28: protótipo estático DOM Premium V4 (`prototypes/central/v4-premium.html`); A, B e C mantidos para comparação.
- Imagens do acervo novo efetivamente examinadas (IDs do RELATORIO.csv): 02, 03, 04, 06, 07, 18, 24, 36. As demais ficam para estudo por módulo (elenco, mercado, draft, arena, campus, UT) nos ciclos seguintes. A pasta auditoria-hardware não foi acessada.
- Último comentário tratado antes deste ciclo: CHATGPT-REVIEW 7355841794 (19:14), segundo aceite visual **reprovado**.
- **Central V3 (2c09e25) foi reprovada pelo responsável** ("ainda parece ser a mesma coisa que antes"). Não replicar a V3. A lógica, os testes e as rotas da V3 continuam no app; o design será substituído pela direção escolhida.
- Ciclo 26: fluxo da partida persistente ao recarregar (P1) entregue (16d7446).
- Ciclo 27: três protótipos estáticos (A, B, C) em `prototypes/central/`, fora do build.
- CI remoto: c047f72 e 91a6e1c verdes (correção da falha intermitente confirmada no CI).
- Bloqueios: nenhum.
- P2 registrados e não iniciados: fontes de dados (GRID, Oracle's Elixir, chaincc, HF, PandaScore, Liquipedia), modelagem SBD1, ZenGM Legacy/Soccer Sim/Dynasty/Openfoot; DOM Editor só após a finalização (7354403570).

## Última verificação
- 1.281 retratos V12 extraídos, validados por SHA-256 e hospedados no deploy experimental 6e79449. Não reenviar o ZIP.
- Leaguepedia: 20 perfis, 3.287 partidas contabilizadas por posição, 289 movimentações. Snapshot salvo.
- Commit 3ac4ac00: novo modelo de atributos por posição e amostra; testes de sintaxe, identidade, fotos, adaptação e atributos aprovados no run 46650121468.
- O mesmo run falhou na coleta adicional por rate limit Cargo. Snapshot anterior intacto. Não repetir agressivamente; reduzir lote e respeitar limites e espera indicada pelo serviço.
- Logos ainda pendentes de integração. Exibição completa no navegador não homologada.
- Produção não deve receber mudanças experimentais sem validação.

## Próximo ciclo
1. Ler este checkpoint, head atual, PR, últimos runs e builds; conferir se outro agente já alterou o estado.
2. Corrigir coleta com lotes pequenos e pausa diante de rate limit; não contornar restrições. Separar testes offline da coleta.
3. Desenvolver draft com champion pool e sinergia, depois testes de simulação determinística e relatórios. Preservar IDs, saves, retratos e design.
4. Registrar neste arquivo o commit, testes realmente executados, falhas, próximos passos. Manter mudanças na branch experimental. Nenhum serviço pago ou credencial adicional.
5. Se houver bloqueio de conta, custo, autorização, ou nenhuma etapa segura, parar e explicar.

Automação de navegador: cada novo chat deve ler o estado real do GitHub, não depender de mensagens antigas. Não executar simultaneamente com outro ciclo ativo; se houver coleta/teste/build em andamento, não iniciar alterações conflitantes. 

## Ciclo manual — 2026-12-01 10:13 America/Bahia
- Mantido snapshot de 20 perfis. Coleta suspensa em pushes por rate limit; despacho manual de lote máximo 5, intervalo 12 s, sem retry imediato. Não executar até respeitar a pausa do provedor.
- Separada regressão offline da coleta. Novo planejador de draft com busca em feixe limitada, conforto com amostra de vitórias, estratégia, composição e fallback legal anterior. Testes adicionados, execução ainda não confirmada no momento do commit.
- Próximo: consultar CI offline e preview, corrigir falhas; testar partida inteira e preservar saves. Só retomar coleta após cooldown adequado.

## Ciclo manual — 2026-12-01 10:34 America/Bahia
- CI offline do f45c6f9 aprovado (run 46654257858); preview Vercel READY. Coleta Leaguepedia continua pausada; 20 perfis preservados.
- Corrigido adversário em rodada de folga e ordem de avanço do calendário para não avançar por draft inválido. Adicionado teste integrado em VM Node: partidas completas, determinismo com seed, totais de K/D, tabela, serialização e nova temporada. Ainda não executado nesta revisão; consultar CI antes de considerar aprovado.
- Próximo: validar nova regressão, corrigir falhas, avançar playoffs/mercado IA e testes no navegador. Produção preservada.

## Ciclo manual — 2026-12-01 10:57 America/Bahia
- CI 46658025328: identidade, atributos e draft aprovados; teste integrado falhou (3 titulares da paiN, esperava 5). Base real confirma Boal, Namiru, Ceos e técnico Sarkis; não inventar escalações nem substituir a base histórica.
- Ajustado teste para preencher vagas com E.autoLine, verificar agentes livres, propriedade, contrato e saldo, antes de exigir cinco titulares. Nenhuma mudança na base ou produção. Regressão nova ainda pendente.
- Próximo: verificar CI, investigar demais falhas antes de playoffs. Coleta Cargo segue pausada. Logos e navegador não homologados.

## Ciclo manual — 2026-12-01 11:15 America/Bahia
- CI 46662134074 aprovado no b5e4478. Regressão integrada de partidas, saves e tabela confirmada.
- Implementados playoffs regionais simulados: top 4 com semifinais BO3 e final BO5 (top 2 se menos de 4 equipes), classificação regular separada, resultados IA, campeão, arquivo de temporadas e preservação de saves antigos encerrados. Interface e testes ampliados; nova regressão ainda não confirmada.
- Próximo: verificar CI e corrigir falhas; testar Fearless em BO5, mercado IA, patrocínios e navegador. Coleta Cargo pausada. Produção intacta.

## Ciclo manual — 2026-12-01 11:17 America/Bahia
- CI 46665579021 aprovado no f2179a1: playoffs e regressão offline confirmados. Fearless BO5 integral ainda não isolado em teste específico.
- Implementado mercado de IA entre equipes da temporada na virada do calendário, com orçamentos simulados separados, agentes livres e reservas excedentes, até duas compras por clube, proteção do elenco do usuário, persistência e histórico visível. Testes adicionados; nova execução CI ainda não confirmada. A economia dos adversários ainda é simplificada e não contabiliza salários ou receitas de negociações do usuário.
- Próximo: confirmar CI, corrigir se necessário, validar Fearless BO5 e avançar patrocínios, logos e navegador. Cargo pausado, produção preservada.

## Ciclo autônomo — 2026-12-02 (Claude Code, máquina local)
- **Commits:** c8c4911 (Fearless BO5 + guarda), 01f2cdb (evolução por idade, patrocínios, reputação), seguinte com documentação e CI.
- **Testes executados localmente:** as 7 suítes de `tests/*.test.mjs` e `node build.mjs`, todos aprovados. Teste de navegador (Edge headless, desktop e celular) aprovado; detalhes e lacunas em `TEST-REPORT.md`. CI do GitHub ainda não confirmado para estes commits.
- **Fearless BO5:** validado ponta a ponta na base real. A base demo (20 campeões) não comporta Fearless; o interruptor agora recusa e explica.
- **Bug corrigido:** treino de mecânica levava o elenco a 99 em meia temporada (rolagem diária com Math.random e potencial móvel).
- **Referências:** os 6 ZIPs em `referencias/` são uma cópia do site do TransferLoL (V12). Só foram listados e tiveram arquivos de texto extraídos para `referencias/_analise/` (ignorado). Nenhum script executado, nada copiado. Resultado em `FEATURE-COMPARISON.md`.
- **Novos documentos:** CLAUDE.md, ARCHITECTURE.md, ROADMAP.md, FEATURE-COMPARISON.md, TEST-REPORT.md, CHANGELOG.md, SUPPORT.md, SECURITY.md, DEPLOYMENT.md, DISASTER-RECOVERY.md.
- **Próximo:** confirmar CI e preview da Vercel; depois o item 1 do ROADMAP (draft alternado com ordem oficial, counter e flex pick, com testes de regras).
- Produção (`main`) intocada. Coleta Cargo continua pausada.

## Ciclo autônomo 2 — 2026-12-02
- CI do GitHub não pôde ser consultado (repositório privado, sem gh). Passos do CI reproduzidos localmente: aprovados. Preview efb9f40 READY (confirmado pelo usuário).
- dae1671: draft alternado oficial com IA responsiva (`draft-phase.js`, `ui-draft-phase.js`, `tests/draft-phase.test.mjs`).
- Live Demo (`live-demo/`, `live-demo.cmd`): roda visível na máquina do usuário em modo contínuo, porta 5199; recarrega a mesma aba a cada `node build.mjs`. Rodar build só com testes verdes.
- Próximo: ROADMAP "Agora" item 1 (motor de partida: comportamento por perfil, alma de dragão, Ancião, MVP).

## Ciclo 3 — 2026-12-02 (prioridade visual)
- e0c399f motor (alma, Ancião, perfis, notas/MVP); 1cb8e5c save limitado + feed estruturado + requisitos permanentes; commit seguinte: DOM Arena.
- DOM Arena validada na Live Demo headless: 11/11 funcionalidades, 0 erros de página, todos os abates do motor exibidos em cada partida.
- Homenagem: DOM é filho do responsável; central de simulação = DOM Arena (ver CLAUDE.md). Não remover.
- Retratos de campeões via Riot Data Dragon (política de conteúdo de fãs), carregados pelo navegador, não redistribuídos; aviso na tela. Revisar antes de qualquer monetização.
- Próximo: draft de transmissão (ROADMAP Agora 2).

## Ciclo 4 — 2026-12-02
- Draft de transmissão + champion-art.js. Regressão offline 10/10; Live Demo headless 11/11, 0 erros de página.
- Próximo: redesign premium das demais telas (ROADMAP Agora 3), depois escritório virtual.

## Ciclo 5 — 2026-12-02 (auditoria ChatGPT + shell)
- Commits: 401dcf6 (protocolo e requisitos no plano), 896f055 (P1 DOM Arena: respawn exato, KDA pelo feed, desempate sem Nexus), 2d3e26d (live-demo.cmd + requisitos da tarde), f9abe86 (shell DOM Esports Manager).
- Testes executados: regressão offline 11/11 (inclui novo `arena-model.test.mjs`), `node build.mjs`, Live Demo headless 12/12 e 0 erros, capturas 1366/1920/celular. Padrão do launcher CMD testado no cmd.exe real.
- Comentários do PR lidos via API REST (credencial do git, sem gh). Live Demo visível mantida desligada (pressão de memória).
- Pendências P2 da auditoria: personagens com corpo/animação, ícones de itens, fotos dos adversários no draft, teste de fallback de retratos.
- Próximo: dashboard (Central) com próxima partida, calendário, notícias e mensagens → base da NEXUS Inbox; depois complexo do clube.

## Ciclo 6 — 2026-12-02
- 26aa442: NEXUS Inbox fase 1 (inbox.js, ui-inbox.js/.css) + faixa da Central. Nenhum comentário CHATGPT-REVIEW novo desde 12:03.
- Testes: inbox.test.mjs aprovado; build; Live Demo headless 13/13, 0 erros; capturas 1366/1920/celular sem rolagem horizontal.
- Próximo: Inbox fase 2 (ações com consequência no motor, idempotentes) ou pendências P2 da DOM Arena; depois complexo do clube.

## Ciclo 7 — 2026-12-02
- 9f9211c: Inbox fase 2 (escolhas com consequência na moral, promessas com prazo, efeitos únicos e à prova de save adulterado). Sem comentários CHATGPT-REVIEW novos.
- Testes: inbox.test.mjs e inbox-actions.test.mjs aprovados; build; Live Demo headless 14/14, 0 erros.
- Próximo: pendências P2 da DOM Arena (personagens com corpo e animação, ícones de itens, fotos dos adversários no draft) ou complexo do clube.

## Ciclo 8 — 2026-12-02
- 7f84016: personagens da DOM Arena com corpo e poses vindas de eventos, ícones próprios de itens, titulares adversários no draft, correção do vão em páginas curtas. Sem comentários CHATGPT-REVIEW novos.
- Testes: arena-model.test.mjs (ampliado) aprovado; build; Live Demo headless 14/14, 0 erros; capturas de perto.
- Pendente da auditoria: teste de fallback de retratos e validação visual celular da Arena.
- Próximo: complexo do clube (mapa original de esports com atalhos) ou Inbox fase 3.

## Ciclo 9 — 2026-12-02
- Complexo do clube v1 (ui-complex.js/.css, item "Complexo" no menu, tecla 2). Sem comentários CHATGPT-REVIEW novos.
- Testes: build; Live Demo headless 15/15, 0 erros; capturas 1920/1366/celular.
- Próximo: Inbox fase 3 (personalidade e ambição, pedidos de transferência, propostas de clubes, metas da diretoria) ou delegação/simulação longa (ROADMAP bloco 2).

## Ciclo 10 — 2026-12-02
- d3e8851: núcleo de delegação e simulação longa + correção de não determinismo do save (rolagem antiga de treino). Commit seguinte: tela Comissão e simulação (ui-sim.js/.css), atalho na Central, passo na Live Demo.
- Testes: regressão offline 14/14; sim-long.test.mjs estável (4 execuções); build; Live Demo headless 16/16, 0 erros.
- Atenção: ~0,85 s por partida no Node; 20 anos levaria ~5 min. Save com 476 KB após 3 temporadas: medir 20 temporadas antes de anunciar o modo de 20 anos como estável.
- Próximo: perfil de desempenho do passo de partida (draft em feixe, inbox, crescimento) e teste de 20 temporadas; depois comissão contratável.

## Ciclo 11 — 2026-12-02
- 8851b1f: auditoria de determinismo (CHATGPT-REVIEW P1 13:30). Causa raiz removida (rolagem antiga de treino no núcleo), não mascarada; paradas da simulação sem efeito colateral; tests/determinism.test.mjs.
- 60f1e06: planejador de draft memorizado, 2,6× mais rápido, hash de save idêntico (ca7c948e6d3698a5).
- tests/bench/long-run.mjs: 20 temporadas em 117 s, save 1,23 MB e estável (limites de histórico e Inbox).
- Testes: regressão 15/15 (3 min 13 s), build, Live Demo headless 16/16.
- Próximo: comissão técnica contratável (atributos, salário, efeito explicado no treino e na escalação), com migração de save e passo na Live Demo.

## Ciclo 12 — 2026-12-02
- Revisões novas: persistência (13:47) e limite de RAM (13:51).
- RAM: tools/mem-guard.mjs, verificação embutida na Live Demo, regra permanente em CLAUDE.md e ROADMAP.
- Persistência: benchmark (CPU domina; JSON ≤ 6 ms; save ≤ 1,25 MB). nexus-store.js + ui-store.js: espelho IndexedDB, recuperação, backups e falhas visíveis. Plano por etapas em ROADMAP.
- Testes: store.test.mjs; regressão completa; build; Live Demo headless 17/17.
- Próximo: histórico de partidas fora do save principal (IndexedDB por temporada), depois comissão contratável.

## Ciclo 13 — 2026-12-02
- Sem revisões novas. staff.js + painel na tela Simulação: comissão contratável (2 funções), efeitos verificáveis no motor, neutra quando vazia. Gancho E.devBoost em developWeek.
- Testes: staff.test.mjs; regressão 17/17; build; Live Demo headless 18/18 (memória livre ~9,6 GB).
- Próximo: avisos da comissão na Inbox (contrato terminando, salário atrasado) e analista; depois histórico fora do save principal.

## Ciclo 14 — 2026-12-02
- Sem revisões novas. Avisos da comissão na Inbox via E.inboxSources (ids estáveis, sincronização só com comissão ativa para manter neutralidade).
- Testes: regressão 17/17; build; Live Demo headless 18/18.
- Próximo: analista com efeito verificável (relatório de tendências do adversário usado pelo planejador de draft) ou histórico fora do save principal.

## Ciclo 15 — 2026-12-02
- Sem revisões novas. Analista: rodadas extras de draft não deram ganho (28/48 vs 29/48); não implementado.
- Mercado realista fase 1: transfer-talks.js + ui-talks.js (+css), passo na Live Demo, teste no CI.
- Testes: regressão 18/18; build; Live Demo headless 19/19.
- Próximo: cláusulas (buyout) e empréstimos; IA vs IA usando as mesmas regras.

## Ciclo 16 — 2026-12-02
- CHATGPT-REVIEW 15:06 (P1 redesign visual). Primeira entrega: Ultimate Team (ui-ut.js/.css) — lobby, squad em mapa, coleção com filtros, abertura de pacote com revelação progressiva, raridades distintas.
- Testes: regressão 18/18; build; Live Demo headless 20/20; capturas 1366 e celular.
- Próximo no redesign: Central de carreira com 5 titulares, calendário, notícias e forma; depois complexo em pixel art próprio e landing/hub de modos.

## Ciclo 17 — 2026-12-02
- Redesign (CHATGPT-REVIEW 15:06), segunda entrega: Central (ui-home.js/.css) com titulares, calendário, classificação, mensagens e clube; painel clássico preservado.
- Testes: regressão 18/18; build; Live Demo headless 21/21; capturas em 3 resoluções.
- Próximo: complexo em pixel art próprio; depois landing/hub de modos e mercado com filtros (liga, nacionalidade, idade) e detalhes lado a lado.

## Ciclo 18 — 2026-12-02
- Redesign, terceira entrega: complexo em pixel art própria (ui-complex.js reescrito, mesmos destinos, teclado e lista de atalhos).
- Testes: regressão 18/18; build; Live Demo headless 21/21; capturas dia, noite e celular.
- Próximo: landing/hub de modos (Carreira, Ultimate Team, Carregar, Configurações) e mercado com filtros e comparação.

## Ciclo 19 — 2026-12-02
- CHATGPT-REVIEW 16:03 (campus vivo, interiores). Campus v2: arena central, 11 prédios, pan/zoom/foco, painel lateral com interior (loja e museu animados), dados honestos, NPCs decorativos com pausa e modo leve.
- Vercel: status do commit 22b5a7d = success (painel Vercel); preview por etapa informado no PR.
- Testes: regressão 18/18; build; Live Demo headless 21/21.
- Próximo: landing/hub de modos; mercado com abas e filtros; polimento UT (partículas, sons opcionais).

## Ciclo 20 — 2026-12-02
- CHATGPT-REVIEW 16:11 (retratos Central) corrigido; 16:16 consolidado (sidebar, cartas, retratos ausentes, Arena UT, mercado UT, admin, monetização futura bloqueada) registrado; 16:17 relatório de uso: métricas de cota não acessíveis de dentro da sessão (informado como indisponível).
- Testes: regressão 18/18; build; Live Demo 21/21.
- Próximo: novo shell/sidebar premium recolhível; auditoria de retratos ausentes (Liang, Bio, Turtlaren, Kaido, Trailblazer, Xiao Yu, PhyMini) e fallback de silhueta; depois Arena UT offline com o motor da carreira.

## Ciclo 21 — 2026-12-02
- CHATGPT-REVIEW 16:21 (fluxo único e retratos): fallback de retrato (bd1eaf0) e fluxo único Draft → Arena (f82366a). Matriz consolidada no ROADMAP.
- Testes: regressão 18/18; build; Live Demo headless 22/22.
- Próximo: mapa da Arena com rio, selva, bases, inibidores, Nexus e legenda, ligado aos snapshots; depois a sidebar premium recolhível; depois a Arena UT offline reutilizando o fluxo.

## Ciclo 22 — 2026-12-02
- CHATGPT-REVIEW 16:59 (benchmark) registrada em FEATURE-COMPARISON. Mapa da Arena: rótulos, plataformas e legenda.
- Testes: regressão 18/18; build; Live Demo 22/22.
- Próximo: sidebar premium recolhível; depois Arena UT offline reutilizando o fluxo único; persistir o estado do fluxo para sobreviver a recarregar a página.

## Ciclo 23 — 2026-12-02
- Menu lateral v2 recolhível (pedido do consolidado 7351696806).
- Testes: regressão 18/18; build; Live Demo 23/23.
- Próximo: Arena UT offline reutilizando o fluxo único (adaptador de cartas → escalação do motor, sem alterar a carreira); persistir o estado do fluxo.

## Ciclo 24 — 2026-12-02
- CI remoto: causa raiz dos dois jobs vermelhos corrigida (5d57c79, 8d16cc6); run de 8d16cc6 verde.
- Pacote local DOM-Review-2026-12-02 lido (auditoria.md, draft-legado, draft-iniciais, índice de quadros); achado P1 confirmado e corrigido: entradas de partida unificadas (ad42a7f).
- Revisões P2 de dados (GRID, Oracle's Elixir, chaincc, etc.) e de redesign por tela registradas para ciclos seguintes; nada baixado nem integrado.
- Testes: regressão 18/18; build; Live Demo 24/24.
- Próximo: terreno da Arena (rio curvo, caminhos de selva, obstáculos); persistir o estado do fluxo; Arena UT offline.

## Ciclo 25 — 2026-12-02
- Tela piloto visual (2c09e25): Central, barra superior e pré-jogo. Referências lidas: transferlol-central.jpg, brfc-modos.jpg, brfc-landing.jpg (além de auditoria.md, draft-legado, draft-iniciais e índice de quadros no ciclo 24).
- Testes: regressão 18/18; build; Live Demo 24/24 (passo da Central atualizado para a nova estrutura).
