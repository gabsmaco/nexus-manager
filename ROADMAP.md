# Roadmap

Ordem definida pelo impacto no jogo e pelas lacunas em `FEATURE-COMPARISON.md`. Cada item só conta como concluído com teste executado e, quando houver interface, validação no navegador.

## Situação em 2026-12-10 (beta c0ba27e)
Entregue neste dia, com regressão e Live Demo: tema da carreira na cor do clube (7 clubes com paleta medida), escudos da DOM Arena no mesmo tamanho, propostas e venda de jogadores, conselhos do draft sem a posição secreta do adversário, CI verde.
Aberto, nesta ordem: troca de lado completa no draft e na Arena (M3), Dragão e Barão (M7, risco alto, aviso antes), pausa do coach fases 2 a 5, treinador IA, ocultar liga, Salas pelo Firebase (precisa de projeto de teste ou emulador).
Ideia a decidir pelo titular: propostas pelos nossos jogadores só de clubes do mesmo nível ou acima (hoje o comprador é sorteado entre todos).

## Concluído
- [x] Fearless BO5 validado ponta a ponta (jogo 5 forçado, 50 campeões distintos) — `tests/fearless.test.mjs`
- [x] Guarda de Fearless para bases com poucos campeões (demo)
- [x] Evolução por idade real, potencial simulado, reputação e patrocínios — `career-growth.js`
- [x] Correção: treino de mecânica inflava elencos até 99
- [x] Matriz comparativa com a referência
- [x] Draft alternado com ordem oficial, IA de bans/picks (counter, flex, negação) e lock na partida — `draft-phase.js`
- [x] NEXUS Live Demo: navegador visível jogando sozinho, controles, relatórios, recarga por build — `live-demo/`

## Decisões do titular, 2026-12-03 (7387754304, 7387779684, 7387814782, 7387980937, 7388014956)
- **Sem metas de data.** Qualidade primeiro: progresso medido por evidência (status na fila), sem cronograma nem pressão de prazo.
- **Primeira versão privada jogável:** carreira offline **e** Ultimate Team, os dois como pilares, com o UT como destaque visual e de gameplay. Critérios na fila:
  - `v1-temporada`: 3 seeds × 3 times;
  - `v1-decisoes`: comparações pareadas, sem limiar arbitrário;
  - `v1-roteiro-30min`.

  Usabilidade não equivale a retenção comprovada.
- **Ultimate Team 100% online no produto final.** O UT offline atual é só protótipo interno de desenvolvimento.
  - Agora: fronteiras de domínio e contratos versionados (`ut-contratos`), com save e economia do protótipo isolados.
  - Progresso e moedas de teste nunca migram para a economia oficial.
  - Ranking, mercado entre usuários, PvP e desafios oficiais só com backend autoritativo e com os gates.
- **Duas edições** (em avaliação técnica, sem fork): **DOM Offline** (carreira, Arena, desafios locais) e **DOM Online** (UT definitivo). Mesmo motor, UI e tokens; perfis de build próprios; saves, economia e credenciais separados.
- **Desafios semanais offline:** aprovados (`desafios-semanais`). Sem ranking oficial, prêmio ou alegação de anti-cheat.
- **Universo DOM original:** adiado (DEPOIS). Isso não autoriza distribuir PI de terceiros.
- **Demo privada permanente para playtest do titular:** atalho na Área de Trabalho, atualizado só após os gates (`docs/dev/PRIVATE-DEMO.md`).

## GATE OBRIGATÓRIO: RELEASE-SECURITY (CHATGPT-REVIEW 7360717918, 2026-12-02)

**Nenhuma divulgação, publicação pública, landing, beta aberto ou merge na main** antes de login e proteção anti-cheat nas versões de navegador e PC instalável.
- Modelo de ameaças, arquitetura-alvo e critérios de aceite: `docs/security/RELEASE-SECURITY.md`.
- O Denuvo é referência de resistência, não promessa de equivalência. O custo continua zero.
- O kit de divulgação (`docs/marketing/`) fica preparado, mas só pode ser usado depois deste gate, de revisão de direitos e da aprovação do responsável.

## Agora: DOM Premium V5, foco LoL (CHATGPT-REVIEW 7362313670, 7362336376, 7362427910, 7362542116, 7362707332)

Evolução visual de todo o jogo, com qualidade de jogo de esports. O V4 continua como base e rollback.
- **Ordem:** pilotos Complexo e Arena; depois Central, Elenco, Comissão técnica e Mercado, Draft, Temporada, Mensagens e social, Resenha, UT, Patrocínios, Simulação, Configurações e onboarding.
- **A cada módulo:**
  - estudar e registrar as referências abertas (`docs/v5/V5-REFERENCIAS.md`);
  - capturas antes/depois na mesma resolução;
  - benchmark (`ui-perf`), hit-test e 1366/1920/390 px;
  - Live Demo e rollback.
- **Arte e desempenho:** arte original (SVG, tiles, atlas). Carregamento sob demanda, animação só visível, modo leve e movimento reduzido.
- **Fora de pausa:** não suspende P1, elencos reais, motor, segurança e integridade de dados.
- **Estado:**
  - **Complexo:** piloto 1 feito (d8dda5a).
  - **Arena:** próximo.

## Critério permanente: boas práticas Dev e DBA (CHATGPT-REVIEW 7362894710)
Todo commit passa pelo `docs/ENGINEERING-CHECKLIST.md`. Os limites das métricas estão declarados lá.

## P1: integridade competitiva (CHATGPT-REVIEW 7362840088)
1. **Feito (5fe8267):** temporada Tier 1 só com participantes documentados (`league-base.js`, base 2026, `NAO_VERIFICADO`). As demais equipes jogam numa divisão de acesso simulada e rotulada. A Academy nunca é promovida automaticamente. Reproduzido o caso Juventus Gaming White.
2. **Parcial (8642eb5):** auditoria de integridade só leitura (`tools/audit-catalog. CBLOL 2026 corrigido com as inscrições coletadas (84a3195). Coletor de inscrições por evento sob pedido em 246c770 (`events-request.json`, workflow `events-leaguepedia.yml`).mjs`, relatório em `docs/data/CATALOG-AUDIT.md`), com tier derivado das ligas dos jogadores. Falta:
   - equipes, aliases, squad principal e Academy;
   - região, tier e status inativo;
   - inscrições por evento e temporada (CELOL, Liga Galáctica, Circuito Desafiante), com fonte e data.
3. CBLOL 2027:
   - só participantes oficialmente confirmados;
   - torneio de promoção e vaga convidada como pendência rotulada, sem inferir vencedor;
   - coletor ampliado de `TournamentRosters` por liga e temporada (lote ≤ 5, 12 s).
4. Regras versionadas por ano e região:
   - Tier 1 (LCK, LPL, LEC, LCS, LCP) e internacionais (First Stand, MSI, Worlds), com seeds e formatos documentados;
   - formato futuro não anunciado entra como regra simulada rotulada.
5. Academy gerida em separado: escalação e contratos por squad, chamadas de base conforme regulamento. A IA também progride.
6. Peneiras (inspiradas em programas públicos de base):
   - orçamento, vagas e olheiros;
   - avaliação simulada, partidas-teste, parecer da comissão, shortlist, convites e promoção;
   - talentos claramente fictícios, separados do catálogo real, sem nomes de pessoas reais nem dados de menores;
   - potencial revelado aos poucos.

## Narrativas pós-aposentadoria (CHATGPT-REVIEW 7362803912)
- **Transição determinística:** aposentado indeciso → alternativas ponderadas por experiência, interesses documentados e contexto → atividade → evolução e eventual retorno.
- **Destinos:** coach/analista (entra no mercado real da comissão pelo mesmo ID, sem duplicidade), comentarista, streamer, faculdade, negócio, vida rural, afastamento.
- **Fatos e ficção:**
  - fatos só com fonte pública, data e confiança (inclusive o caso citado pelo responsável, a verificar antes);
  - manchetes, dilemas e falas sempre rotulados como ficção do save;
  - não afirmar contratação oficial real nem atribuir opiniões a pessoas reais.
- **Conteúdo:** pools locais de manchetes, trocadilhos e comentários da DOM Resenha, sem LLM pago e sem humilhação.
- **Ritmo:** eventos raros, com cooldown e histórico persistente. Integra com o retorno de ídolos, as notícias e as cartas.
- **Testes:** save/load, determinismo, cada destino, perfis sem dados e separação entre fato e ficção.

## Concluído: profundidade funcional da comissão técnica (CHATGPT-REVIEW 7360528297, 2026-12-02)

O responsável escreveu: "O design está super aprovado". A **identidade DOM Premium V4 está aprovada** e a fase de reformulação geral está encerrada. A partir de agora:
- **Visual:** apenas refinamentos pontuais, acessibilidade e consistência.
- **Prioridade:** motor e Arena, carreira e mercado, elencos CBLOL 2027 verificados com fontes, notícias e rumores separados de fatos, UT e os demais requisitos.
- **Limites:** aprovação estética não é homologação funcional nem autoriza merge ou lançamento. A main continua intacta.

**Comissão técnica real e mercado de profissionais** (CHATGPT-REVIEW 7360569773). Expande `staff.js`; não é um sistema paralelo. Entra depois de estabilizar a base de elencos, em etapas com testes:
1. **Base de profissionais** (`staff-base.js`): pessoa com ID estável, nick, nome público se houver, funções múltiplas (Head, Assistant, Strategic, Positional Coach, Analyst, Performance Coach, Team Manager), região, histórico de clubes e fonte.
   - Situação do vínculo: EMPREGADO, LIVRE_CONFIRMADO, DESCONHECIDO, APOSENTADO ou RUMOR. **Ausência de informação não significa livre.**
   - Sem salários reais inventados.
2. **Coleta CBLOL/Academy na Leaguepedia** (TournamentRosters/RosterChanges com funções de staff), com os mesmos limites do coletor de elencos.
3. **Atributos simulados 1–100**, rotulados como tal: experiência, estratégia/draft, análise de adversário, treino/desenvolvimento, comunicação/gestão e lane quando couber.
   - Calibração transparente pelo histórico, com incerteza quando o histórico é escasso.
   - Nenhuma afirmação pessoal negativa.
4. **Mercado de comissão técnica V4**: filtros, perfil, comparação e proposta (salário, duração, bônus e multa simulados), contraproposta e recusa, renovação e rescisão, folha e concorrência da IA.
5. **Delegação por função e nível**, com efeitos determinísticos calibrados e sem decisões duplicadas.
6. **Ex-jogadores promovidos a treinador** no universo simulado.

**Invariantes:**
- uma pessoa não ocupa vínculos incompatíveis ao mesmo tempo;
- transações atômicas e migração de save;
- testes de contrato, folha, duplicidade, IA, delegação e temporadas.

## Concluído: reformulação visual (prioridade de 2026-12-02)
1. **DOM Arena** — primeira versão entregue (mapa 2D próprio, 10 campeões com retratos, HUD com foto, vida, nível, KDA, ouro e itens, narração, abates, multi-kills, team fights, ACE, dragões, alma, Ancião, Barão, Arauto, torres, inibidores, Nexus, câmera de destaque, replay, velocidade, som opcional). Próximo: animação de combate mais rica (projéteis por tipo de campeão), farm visível por jogador, minimapa de visão, transições de entrada.
2. **Draft de transmissão** — primeira versão entregue (cronômetro, retratos, fotos, recomendações com motivos, counters/sinergias, histórico). Próximo: animação de pick em tela cheia, logos reais quando houver acervo autorizado. layout broadcast com fotos dos 10 jogadores, retratos de todos os campeões, logos, placar da série, cronômetro regressivo, filtros por posição, busca, counters, sinergias, recomendações do treinador e histórico de escolhas.
3. **Redesign premium** de toda a interface (dashboard, menu, elenco, cartas, perfil, mercado, calendário, classificação, finanças) com qualidade de jogo comercial.
   - **Direção DOM Premium V4 APROVADA pelo responsável (2026-12-02, CHATGPT-REVIEW 7356587060)**: "o painel gostei, só não pode ficar pesado". Isso aprova a direção, não homologa todas as telas. Ordem de integração: Central (feito em c4e1ba5), shell com navegação horizontal, pré-jogo, depois os demais módulos com a mesma identidade. Commits pequenos e reversíveis.
   - **Orçamento de desempenho (critério de aceite)**, medido com `node tests/bench/ui-perf.mjs 3 <página> <rótulo>` (mesmo navegador, viewport 1366×768, save novo, mediana de 3):
     - assets essenciais de uma tela: no máximo +500 KB gzip;
     - memória (heap JS) sem aumento sustentado acima de 15%;
     - tempo até a interface utilizável e tempo de interação: regressão acima de 10% deve ser investigada;
     - nenhum quadro lento nem tarefa longa em repouso.
     As metas serão ajustadas com evidência. Linha de base da Central V3 (2026-12-02): utilizável em 898 ms, heap 14,6 MB, 3.201 nós de DOM, interação 74,8 ms, 632,4 KB gzip essenciais.
   - **Regras técnicas:**
     - imagens WebP com dimensões explícitas e lazy-load fora da primeira dobra, sem carregar os 1.281 retratos de uma vez;
     - CSS/SVG leves e animações só com transform/opacity, pausadas com a aba oculta e desligadas em reduced-motion;
     - sem WebGL, vídeo de fundo ou framework novo só por estética.
4. **Escritório virtual** (central do técnico: e-mails, propostas, diretoria, comissão).
5. Depois do visual: scouting, finanças mensais, confirmar job `live-demo` no CI.

### Correções de auditoria (CHATGPT-REVIEW 2026-12-02, f97b9c2)
- [x] P1 DOM Arena: partida decidida por desempate aos 60 min (`report.capped`) não pode mostrar Nexus destruído; estruturas reais preservadas.
- [x] P1 DOM Arena: respawn exato registrado no feed (nível no instante do abate); KDA do HUD coerente com o placar em cada abate e no seek.
- [x] P2 Personagens com corpo e animação próprios, ícones de itens próprios, fotos dos adversários no draft (7f84016). Próximo: sprites mais ricos por classe de campeão, projéteis.
- [ ] P2 Testes: replay capped, seek, respawn, KDA, cronômetro, fallback de retratos; validação visual desktop/celular.

## Próximos grandes blocos (requisitos do responsável, 2026-12-02)
- **Base de elencos versionada e nova carreira 2027** (CHATGPT-REVIEW 7356655205). Prioridade: começar uma nova carreira com os elencos confirmados e atuais, incluindo a janela de transferências para 2027.
  - **O que está feito:** `roster-base.js` (NexusRosters) é a base por temporada e região. Cada entrada traz clube, jogador, posição, titular/reserva/comissão, status, fonte, data de publicação e data efetiva. Status possíveis: CONFIRMADO (exige URL https e data), REPORTADO (exige fonte identificada), RUMOR e NÃO VERIFICADO. Só CONFIRMADO forma o elenco inicial; o resto vai para o feed de mercado, rotulado. A base é entregue vazia (nada inventado) e é coberta por `tests/rosters.test.mjs`.
  - **Próximos passos:**
    1. Coleta incremental no CI (Leaguepedia RosterChanges dos times do CBLOL desde novembro de 2026, lote ≤ 5, espera de 12 s, sem retry agressivo), entrando como NÃO VERIFICADO ou REPORTADO.
    2. Revisão manual para promover a CONFIRMADO com o anúncio oficial do clube ou da liga.
    3. Opção "Nova carreira 2027" que aplica o elenco confirmado sem apagar saves de outros usuários; o reset do save de teste do responsável é oferecido, não automático.
    4. Depois, as demais regiões.
  - **Fontes:** anúncios oficiais de clubes e ligas e bases autorizadas. Jornalistas e canais citados pelo responsável (por exemplo, LoL Insider, Mitas e a grafia "Luís Showntana", que ainda precisa ser conferida) entram como REPORTADO ou RUMOR conforme a evidência. Só por mecanismos permitidos (páginas públicas e RSS), sem contornar login ou rate limit, sem API paga e sem LLM obrigatório. Fonte inacessível vira pendência de revisão manual.
Ordem planejada; cada bloco começa por um núcleo testável e cresce por etapas.
1. **NEXUS Inbox** — fase 1 concluída (26aa442: mensagens de eventos reais, filtros, busca, arquivo, limites, testes). Fase 2 concluída (9f9211c: promessas de titularidade e renovação, entrevista, moral, efeitos únicos). Fase 3: personalidade/ambição por jogador, pedidos de transferência, propostas de outros clubes, diretoria com metas. Escopo completo: mensagens persistentes por save (IDs estáveis, deduplicação, limite de histórico), categorias, filtros, busca, lidas/arquivadas, ações com consequências no motor (moral, confiança, promessas com prazo, renovação, transferências, entrevistas) aplicadas uma única vez.
2. **Delegação e simulação longa** — núcleo concluído (sim-long.js, ui-sim.js: treino e escalação delegáveis, simular até 20 anos com paradas). Desempenho medido: ~0,32 s por partida, 20 anos ≈ 2 min, save estável em ~1,2 MB. Comissão contratável feita (treinador de desenvolvimento e preparador físico, staff.js). Pendente: analista com efeito verificável no draft, delegar mercado/renovação/imprensa, aprovação prévia, mensagens da comissão na Inbox (feito no ciclo 14). Escopo completo: central de responsabilidades (manual / delegado / com aprovação), comissão contratável, simular semana/mês/temporada/5–20 anos com pausa, autosave e condições de parada; modo rápido sem DOM Arena com resultado idêntico ao avanço manual.
3. **Mercado realista** — fase 1 feita (transfer-talks.js, ui-talks.js: sondagem → clube → atleta → registro). Próximas: cláusula de rescisão (buyout), empréstimo com opção, IA vs IA pelas mesmas regras, perfis de clube configuráveis, rumores com credibilidade. Escopo: fases de negociação, valor × pedido × buyout × multa, empréstimo com opção, perfis de clube configuráveis (sem valores reais inventados), IA vs IA, rumores com credibilidade.
4. **IA multiagente** — utilidade, memória por save, informação limitada, objetivos distintos, explicações; sem LLM pago.
5. **Roleswap** — familiaridade por posição, consentimento, período de teste, regressão.
6. **NEXUS Social** — feed interno de rumores, imprensa e torcida ligado ao save; ficção sempre rotulada.
7. **Seleções (ENC)** e **investidores / SAF / parcerias** com propostas ficcionais rotuladas.
8. **Cartas originais e Ultimate Team** — redesenho visual feito no ciclo 16 (lobby, squad em mapa, coleção, abertura com revelação). Pendente: cartas históricas com dados verificáveis, sons próprios opcionais, partículas leves, química explicada. (bronze/prata/ouro, ídolos com dados verificáveis, pacotes só jogando).
9. **NEXUS Shield + contas** — threat model, backend gratuito server-authoritative, login Google/e-mail (X após avaliação de custo), testes de adulteração e LGPD.
10. **Desktop (Tauri 2)** — instalador Windows, saves locais com backup, atualização assinada, GitHub Releases após homologação.
11. **Intelligence Feed** — coleta agendada de fontes públicas autorizadas (RSS/APIs oficiais), proveniência, rumor × fato, fixtures offline; só atualiza base de novos saves.

## Depois
- Comissão técnica (analista, auxiliar, olheiros) com efeitos medidos em teste.
- Base / academia com jogadores gerados claramente marcados como fictícios.
- Empréstimos e multa rescisória; negociação com contraproposta.
- Moral de vestiário: rachas e eventos (sem expor pessoas reais a situações inventadas: eventos negativos usam linguagem neutra).
- Regra de importados e residência.
- Formatos: fase suíça, dupla eliminação, MSI/Mundial simulados.
- Redesign premium por tela (dashboard, perfil, comparação, mercado, draft, partida).
- Divisão gradual de `engine.js` em módulos (ver `ARCHITECTURE.md`).

## Plataforma (quando houver demanda)
- Contas e saves na nuvem (plano gratuito), servidor autoritativo para modos competitivos.
- Painel admin, chamados de suporte, página de status (ver `SUPPORT.md`).
- Rankings e ligas online.

## Fora de escopo
- Cobranças reais, loot boxes pagas, vantagem competitiva paga.
- Cópia de código, arte, sons ou textos de terceiros.
- Postagens reais de redes sociais ou rumores atribuídos a pessoas reais.

## Registrados em 2026-12-02 (CHATGPT-REVIEW, tarde) — status real
| Requisito | Status | Dependências |
|---|---|---|
| **P1 Shell/menus premium** (direção A broadcast + B estrutura FM; C só na home/Ultimate Team), topbar/sidebar sem duplicação, dashboard com próxima partida, calendário, notícias, mensagens e avançar tempo; atalhos de teclado; 1366×768 e 1920×1080 | em andamento | — |
| **Identidade DOM Esports Manager** (marca DOM, slogan "Toda lenda começa com um sonho.", dedicatória "Dedicado ao meu filho, DOM.", logo original). Não renomear repositório, domínio, chaves de save, IDs nem APIs internas | em andamento | shell |
| **Complexo do clube** (referência visual Brasileirinho FC, adaptada a esports: Gaming House, scrims, DOM Arena, academia, diretoria, escritório, analistas, loja/troféus) com atalhos diretos | v1 concluída (ui-complex.js); academia entra quando houver base/academia; clima e animações leves depois | shell |
| **Match Center** (referência funcional Live LoL Esports, GPLv3: sem incorporar código): gráfico de diferença de ouro, comparação por posição, timeline, relatório pós-jogo; só métricas que o motor produz | planejado | DOM Arena |
| Calibração offline do motor com dados profissionais autorizados (proveniência, validação fora da amostra) | planejado | Intelligence Feed |
| **DOM Fantasy** (CBLOL real, sem apostas nem prêmios), ligas privadas, ranking | planejado | dados oficiais, backend, Shield |
| **Rankings** separados por modo (UT, carreira verificada, Fantasy, atletas/cartas) | planejado | backend, Shield |
| Agrupar shell em Carreira, Ultimate Team, Fantasy, Rankings e Universo DOM | planejado (estrutura prevista no redesign) | shell |
| Editor de base/mods offline com schema versionado, validação e rollback; rankings oficiais isolados | planejado | Shield |
| Correção: `live-demo.cmd` com parênteses não escapados no bloco IF | concluído | — |

## Memória (regra permanente, 2026-12-02)
12 GB de RAM: `tools/mem-guard.mjs` antes de etapas pesadas (mínimo 2,5 GB livres), execução sequencial, Live Demo recusa abrir sem margem. Detalhes em CLAUDE.md.

## Persistência leve e escalável (CHATGPT-REVIEW 13:47, plano)
**Medido** (`tests/bench/persist.mjs`, sementes 2026 e 7; 1/5/20 temporadas): CPU do motor ~5–6 s por temporada; JSON.stringify 1,6 → 5,8 ms; parse 1,4 → 4,5 ms; save 340 KB → 1,23 MB (histórico 90%, limitado a 300 partidas; Inbox limitada a 150); heap 46–87 MB, RSS ~200 MB. Conclusão: armazenamento não é gargalo de velocidade; o risco é integridade (falha de cota silenciosa, sem backup). Nenhum ganho de velocidade é prometido por trocar de banco.
1. **Feito (ciclo 12):** `nexus-store.js`, camada única com adaptadores. localStorage principal + espelho IndexedDB; sequência de gravação fora do estado do jogo (save e determinismo intactos); recuperação se o principal sumir, corromper ou ficar atrás do espelho; cópias antes de migrar (ao abrir), importar, reiniciar e restaurar (5 mais recentes, sem duplicar); falha de gravação visível; painel em Configurações com restaurar/baixar.
2. **Próximo:** separar no IndexedDB o histórico de partidas (por temporada e id estável) do estado ativo, para o save principal ficar pequeno; paginação do histórico na interface; autosave incremental só do que mudou, se medir vantagem.
3. Import/export versionado com verificação de integridade (hash) e teste de rollback de migração com saves reais antigos.
4. Desktop (Tauri): adaptador SQLite embarcado com a mesma interface, transações atômicas, sem serviço separado.
5. Online autoritativo (NEXUS Shield): PostgreSQL só quando houver backend; avaliar cotas gratuitas antes de escolher provedor. Dados offline nunca contam para ranking; servidor separado por modo e conta; nenhum segredo no cliente.
Imagens nunca entram no banco de saves (retratos seguem como arquivos/cache próprios).

## Matriz consolidada de requisitos (2026-12-02, revisão 7351696806)
Estado: **E** entregue e validado localmente · **P** parcial · **—** pendente. Nenhum pedido anterior foi substituído.

| Requisito (ref. PR #1) | Estado | Onde / falta | Depende de |
|---|---|---|---|
| Inbox (7337308608) | P | fases 1–2 (inbox.js, ui-inbox.js); falta fase 3 | — |
| Shield anti-cheat (7337329054) | — | requer servidor autoritativo | backend |
| Desktop Tauri (7337342706) | — | — | aprovação do nome |
| Social, UT, login (7337396790) | P | UT offline: lobby, squad, coleção, pacotes (ui-ut.js); falta Social e login | backend, OAuth |
| Mercado realista (7337454984) | P | negociação em fases (transfer-talks.js); faltam cláusulas, empréstimos, IA × IA | — |
| Seleções, SAF, IA multiagente (7337494218) | — | — | — |
| Delegação (7337539118) | P | treino e escalação (ui-sim.js); faltam mercado, renovações, imprensa | — |
| Simulação longa (7337539118) | E | sim-long.js, benchmark de 20 temporadas | — |
| Roleswap (7337561531) | — | — | — |
| Intelligence Feed (7337597930) | — | só no CI ou servidor | CI |
| Live LoL Esports (7344541461) | — | — | fonte autorizada |
| Menus, shell (7344613847, 7351696806) | P | shell DOM; falta a sidebar premium recolhível | — |
| Identidade DOM (7344651212) | E | marca, dedicatória, DOM Arena | — |
| Fantasy e rankings (7344710953) | — | — | — |
| Determinismo (7346977738) | E | rng injetado, determinism.test.mjs | — |
| Persistência (7347474924) | P | NexusStore etapa 1; falta histórico por temporada no IndexedDB | — |
| RAM (7347562186) | E | mem-guard.mjs, execução sequencial | — |
| Visual: Central, complexo, UT (7349727353, 7351365569) | P | Central, campus v2, UT; faltam landing de modos e mercado com filtros | — |
| Retratos (7351570722, 16:21) | E | enquadramento 4:5, silhueta, falha de carregamento explícita; 374 jogadores sem retrato autorizado | fonte licenciada |
| Fluxo único Draft → Arena (16:21) | P | etapas numa tela, guarda de duplo clique, replay rotulado; falta mapa da Arena com rio, bases e legenda | — |
| Arena UT com o motor da carreira (7351696806) | — | offline vs IA primeiro | fluxo único |
| Mercado UT entre usuários | — | simulado offline primeiro; online só no servidor | backend |
| Painel administrativo e flags | — | protótipo local rotulado como demonstração | backend, RBAC |
| Monetização real | bloqueado | só com aprovação, parecer jurídico e orçamento | — |

## Negócio e conformidade (7367617875, 7367775701; sem execução)
- **Gate de PI antes de tudo:** a política oficial da Riot veda jogos com PI da Riot. Divulgação, monetização ou beta público só com licença escrita e orientação jurídica (`docs/business/RIOT-PLAYBOOK.md`, `docs/business/IP-INVENTORY.md`).
- **Inovação frugal:** nicho brasileiro, 10 funcionalidades excelentes antes de ampliar. Metas propostas, não previsões: 20 testers autorizados, 100 recorrentes, 500 na comunidade.
- **Crescimento orgânico no X:** devlogs reais só depois dos gates e de autorização específica do titular; sem contas criadas, anúncios ou serviços pagos.
- **Alternativa técnica:** "pacote neutro" ou universo original, com o motor e a interface separados da mídia de terceiros.
