# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões experimentais vivem na branch `v0.4.2-match-engine`.

## 2026-12-10 · Lote T: cor do clube na carreira (MSG-142) e escudo da Arena (MSG-141)
- Os 8 clubes com paleta medida pintam destaque, cabeçalho, bordas e botões; os demais seguem no vermelho DOM. Opção em Configurações.
- Os dois escudos do cabeçalho da DOM Arena têm o mesmo tamanho; o logo não vira mais um ponto num quadrado branco.

## [Não lançado] — 2026-12-02
### Lote M (2026-12-10; nada publicado)
- Draft: a IA não revela mais o papel dos campeões escolhidos até o fim; a busca renderiza uma vez por pausa na digitação.
- Draft/lobby: olhar o adversário não contrata mais o agente livre nem altera o save; a contratação acontece na partida.
- Partidas sem semente explícita passam a usar uma semente da carreira, guardada no save (recarregar e jogar de novo dá o mesmo resultado). O pós-jogo só afirma "abaixo do esperado" ou "favorito" com estimativa de 70% ou mais / 30% ou menos e sempre chama de estimativa grosseira.
- Painel do titular para ocultar jogador, time, foto ou escudo sob pedido (reversível, com auditoria). Lista pública só com tipo, id e data.
- Saves de versão antiga não abrem mais: a carreira é descartada com um aviso que pede "Entendi", uma vez só.
### Corrigido e adicionado (2026-12-10; nada publicado, beta segue em ffefe14)
- DOM Arena: o escudo do placar não pisca mais (era recriado ~10 vezes por segundo; agora só muda o que mudou) e fica no ladrilho branco para logos escuros.
- Retrato único com a camisa do clube no Pré-jogo e no Draft; teste `portrait-helper` barra retrato de jogador fora do componente.
- Motor: a tática vale para os dois lados (antes só o azul a lia; espelho 48-51% em todas). Com o vermelho em equilibrado os resultados são idênticos aos anteriores. Eventos do relatório ganharam `at` (segundos absolutos).
- P1-2: o primeiro pacote da coleção traz uma carta por posição. P1-1: o aviso (toast) fica acima do chip do tutorial. P1-16: simular com o draft alternado aberto para como "Draft alternado em andamento" com o botão Ir ao draft, em vez de "Erro do motor". P1-3: aviso imediato na Caixa de entrada quando um reserva supera o titular da posição, com 1 clique para trocar.
- Live Demo: painel de controle oculto em headless; passos alinhados ao produto (abas da ficha, modo transmissão sem controles).

### Adicionado (2026-12-09, noite)
- Ultimate Team: avatar da camisa do time para quem não tem retrato; ficha do jogador com abas; batalha como transmissão (sem velocidade, barra nem Rever).
- Celular e toque: alvos de 44 px, menu embaixo, manifest e ícones próprios, aviso de orientação na DOM Arena; o ajuste automático de escala não encolhe mais a página em toque.
- Primeira experiência: tutorial passo a passo, menu escalonado com "Mais", termos explicados uma vez, botão de arquivo em português, "Por que perdi?" no pós-jogo.
- Saves: versão do formato verificada; save de versão mais nova é preservado e avisado.
- Salas mostram o estado real do servidor. Rodadas com folga são explicadas.
- Segurança: imagens sem atributos inline (preparo para CSP rígida).
- Testes: 12 de navegador e 5 unitários novos; relatório do servidor de salas.
### Adicionado e corrigido (2026-12-08)
- Camisa do clube atual da carreira, com escudo, sobre as fotos dos jogadores.
- Configurações: opção para desligar os retratos de campeões da Riot.
- Menu no celular voltou a mostrar ícones e nomes; títulos sem degradê.
- Escudo no peito não aparece mais cortado; a camisa do Namiru cobre a gola da foto original.
- DOM Arena: mapa novo (arte própria em canvas, também no 3D) e sons sintetizados com narrador opcional em português; nenhum áudio, voz ou imagem da Riot no mapa e no som (patch 31 do Claude do chat).
- Acesso dos convidados pelo navegador: `beta-ligar.cmd`, `beta-convite.cmd` e `beta-desligar.cmd` (servidor só neste computador, login por convite, Cloudflare Quick Tunnel); decisão do titular de 08/12.
- Endereço fixo para convidados: `dom-manager-jogo.vercel.app/online`; ligar e desligar as salas atualiza a página.
- Salas: a batalha abre ao vivo sozinha (na sala online, para os dois jogadores), sem botão de replay (patch 32).
- Draft: o adversário leva cerca de 8 s por ban e 10 s por pick, com "Pular espera" e a análise da comissão sobre os campeões mais jogados (patch 33).
- Configurações: "Salvamento novo (em teste)", desligado por padrão, grava uma segunda cópia transacional e confere com a atual; não substitui a carreira.
- Interface mais enxuta: sem os links de demonstração no rodapé e com explicações curtas nas telas (pedido do titular).
- Auditoria do motor de partidas (`tools/engine-audit.mjs`): 400 partidas sem inconsistências no relatório.
- Draft: a comissão analisa as duas composições (tipo de dano e o que falta).
- Carreira: a ficha do jogador mostra a história real (Leaguepedia), a mesma do Ultimate Team.
- Carreira: com a temporada encerrada, até três clubes da região fazem propostas (simuladas); aceitar leva suas cartas e moedas.
- Redesign: central, salas e nova carreira no padrão rubro-negro (DOM-REDESIGN-01).
- Camisas: a emenda no peito de algumas fotos (Boal) foi corrigida; o início da camisa é lido da própria foto.
- Salvamento reforçado ligado para todos: uma segunda cópia da carreira, usada se a principal se perder (pode ser desligado em Configurações).
- DOM Arena 3D: personagens com silhueta por função e mapa com torres, inibidores, Nexus, Dragão, Barão e lacaios; estruturas e objetivos seguem os eventos da partida (arte própria).
- Ligas: os times das seis ligas principais usam os elencos inscritos em 2026; cada temporada tem todos os participantes; o filtro de ligas lista só quem disputou (inclui o Circuito Desafiante).
- Conta: na primeira entrada o jogador cria a conta (apelido, guardada no aparelho) e começa sem carreira; depois escolhe o clube.
- Telas: a página se ajusta à altura da janela (até 72%) e o menu não rola para o lado; o escudo aparece junto do nome do time nas telas e na camisa.
- Camisas: onde houver a imagem local do uniforme do clube, ela substitui o desenho (não vai ao site de teste).
- Um endereço só para jogar: as salas online funcionam dentro do próprio site.

### Adicionado e corrigido (2026-12-07)
- **Identidade:** visual rubro-negro, ícones novos na Central, no menu e nas posições; "Ultimate Team" passa a "Ultimate Nexus" nas telas (66ca4c1, 2f8789e).
- **Idade:** anos inteiros na ficha da carta e na escolha de clube (c3d1288).
- **Ultimate Team:** a carta revelada abre a carreira real do jogador, só com os dados existentes (fd393b0).
- **Mensagens:** filtros Decisão, Para saber e Resumos; um resumo de mercado por virada; texto completo recolhido; origem vazia corrigida (9f5b43f).
- **Desafio semanal:** luta antes do resultado, com os times do desafio (b152878).
- **Ultimate Team:** cartas fechadas sem indício de raridade; ícone do Squad corrigido (fa3e9b9).
- **Mercado e comissão:** filtros aplicam na hora; quem tem foto primeiro só na ordem padrão (fa3e9b9, 0e796be).
- **Visual:** sala e torcida do Complexo (7e3d2e1, c61b935).
- **Salas:** convites com validade de 30 dias (bd81c6c).
- **Playoffs:** aviso quando falta regra para adversário sem escalação (a46f785).
- **Ultimate Team:** sem carta de uma posição e sem moedas para pacote, "Completar elenco de graça" (c137486).
- **Ultimate Team:** emblemas novos por posição; pacote fechado, tremor, revelação por raridade e "Pular animação" (87cdbd5, 6ec07c3).
- **UT online:** desafio assíncrono contra a defesa de outro jogador, amistoso (154fa39).
- **Operação:** alert.log do BETA, local e sanitizado (d2987f1, ea7b415).
- **Correção de segurança:** a exportação lógica do servidor de salas levava o segredo das partidas (faf4527).

### Adicionado e alterado (2026-12-05, ciclo 117)
- **UT online, etapa 3:** janela de escolha de tática no relógio do servidor, com tela nas salas e passo na Live Demo; volta à partida após queda de conexão.
- **Correção:** a contagem regressiva das salas redesenhava a tela e devolvia a tática escolhida para "Equilibrada" (ee3dec1).
- **UT, cartas:** silhueta, borda e textura próprias por raridade (reconhecíveis sem cor) e comparação lado a lado com estatísticas reais.
- **UT LIVE BATTLE:** a "Batalha contra IA" passa a ser exibida na DOM Arena com o relatório real do motor (dc333ea).
- **Carreira:** `tools/career-stress.mjs` com invariantes por temporada sobre a liga real.
- **DOM Monitor:**
  - camada em linguagem comum;
  - acesso privado pelo iPhone via Tailscale Serve;
  - `/api/brief` e `/api/alert.log` para o Muse;
  - um caminho malformado não derruba mais o servidor.
- **BETA:** `docs/handoff/beta/BETA-STATUS.md` reúne critérios × evidência, limitações e o checklist do piloto.

### Adicionado e alterado (2026-12-05, ciclo 115)
- **DOM ANIMATION ENGINE, etapa 1 (d883254):**
  - botão "Visão 3D (protótipo)" na DOM Arena, com os campeões animados pelo relatório do motor:
    - habilidade no segundo de cada abate (qual habilidade não é registrada pelo motor: rotulada "ilustrativa");
    - ataque por assistência; morte e renascimento.
  - Three.js r171 (MIT) embarcado e carregado sob demanda.
  - Modelos da Riot só na demo privada: Diana e Zyra, com 47 animações inventariadas; sem modelo, figuras originais.
  - Medição real em `docs/dev/anim3d-bench.json`.
- **Live Demo (b5e7219):** o passo das Salas online acompanha a transmissão sincronizada antes do resultado. Corrige o CI de e4a5d8b.
- **DOM MONITOR 3.6 INTELLIGENCE VIEW (114dd16):** aba "Entender (resumo)" com:
  - resumo em 10 segundos;
  - o que mudou, com selo NOVO;
  - 10 projetos por etapas;
  - cartões das 4 IAs com missão × entrega comprovada;
  - problemas e fontes com idade.
  - Leitura dos cabeçalhos do PR com preâmbulo, último sinal preservado e CI por commit.
### Adicionado e alterado (2026-12-04, ciclo 114)
- **DOM MONITOR 3.3:** seis estados claros, aviso de quando o titular precisa agir, atividades reais em segundo plano, cards de agentes e do Creative Hub, e commit local × publicado.
- **DOM AI FAILOVER:** disjuntor persistente para o Gemini, com teto de 10 tentativas, pausa em 429 e assunção pelo Claude.
- **Proteção:** varredura de segredos no build e no CI, com histórico completo; testes anti-tamper.
- **Escudos:** 64 de 211 vêm da segunda fonte. Os aproximados só entram com aprovação registrada, e o uso é privado.
- **Interface:**
  - um único título principal por tela;
  - NEXUS FEED sem magenta saturado;
  - "Importar save" virou botão real.
- **Removido:** a integração com WhatsApp, por confirmação do titular.
### Adicionado (2026-12-04, ciclo 113)
- **Mercado:** filtros combinados por idade, overall, potencial, taxa, salário e contrato a expirar, com ordenação.
### Adicionado e alterado (2026-12-04, ciclo 112)
- **Servidor de salas:** as partidas rodam num pool de workers, com uma computação por sala; a vazão subiu de 173 para 409 partidas/min com 50 pares.
- **Redesign:** tokens da identidade verde com valores exatos, sem mudança visual.
- **Pesquisa de fontes de escudos e fotos:** documentada em `docs/dev/MEDIA-SOURCES.md`.
### Adicionado e alterado (2026-12-04, ciclo 111)
- **NEXUS LIVE:** transmissão contínua da Live Demo no DOM MONITOR, via CDP screencast e MJPEG local. Limitada a 15–30 FPS, pausa sem espectador ou sob pressão de memória, e amplia em tela cheia.
- **Elenco inicial 2027:** relatos de imprensa de confiança declarada pelo titular (status IMPRENSA) definem o elenco inicial, rotulados como projeção. A paiN 2027 é Boal, STEPZ, Namiru, Rabelo e Trymbi.
- **Auditoria completa do Git:** periódica, em `tools/git-audit.mjs`. O painel separa "Precisa de você" de "IAs resolvendo por você".
### Adicionado (2026-12-04, ciclo 110)
- **DOM MONITOR 3.0/3.1:** painel gráfico local e somente leitura, que cabe na janela sem rolagem. Mostra status por evidência, pendências do titular, progresso do BETA, agentes, medidores e detalhes técnicos numa gaveta.
- **NEXUS LIVE:** a Live Demo grava a cada 2 s um JPEG da página que já está testando, e o painel o mostra ao vivo ou como última execução, rotulado. Tem modo tela cheia. Desliga com `NEXUS_NO_LIVE=1`.
### Adicionado e alterado (2026-12-04, ciclos 108–109)
- **Elencos:** relatório de vagas por liga (`docs/dev/ROSTER-GAPS.md`), com status de coleta por inscrito ausente.
- **Mercado da IA:** janela da pré-temporada. A IA busca primeiro a Academy documentada e depois agentes livres com saída documentada, com as mesmas regras de contrato do usuário; disputas são determinísticas.
- **Motor:** a Reserva IA foi removida. Adversário sem jogador elegível adia a partida, sem resultado nem pontos; depois de 3 tentativas a partida é cancelada. IA×IA incompleta é cancelada.
- **DOM MONITOR:** faixa grande de status, alimentada pelo sinal real mais recente.

### Corrigido e adicionado (2026-12-04, lote visual antes do teaser)
- **DOM Arena:** replay de amistoso de sala, sem efeito na carreira.
- **DOM MONITOR:** painel local somente leitura na Área de Trabalho, com estados por evidência e progresso real.
- **Teaser V3:** vitrine legendada, com holofote no diferencial de cada módulo.
- **Escudos e fotos:** coletor pela Leaguepedia; o download foi recusado pela CDN (HTTP 403) e o caso aguarda decisão do titular.
- **Ultimate Team: probabilidades e repetidas.** Tabela de chance por raridade calculada do sorteio real (Flash 3,5%). Reciclagem de cartas repetidas com o valor mostrado antes de confirmar; a melhor cópia e as cartas do squad nunca são recicladas.
- **Ultimate Team:** química do squad com explicação (posição de origem, mesmo time, passado em comum, mesma região; teto de +3 de overall). Copa offline de três etapas contra a IA no motor da carreira, determinística, com recompensa única por etapa, que recarregar não paga de novo.
- **Menu inicial:** Carreira, Modo de Cartas e Salas numa tela só. Abre uma vez por sessão para quem já tem carreira, e reabre ao clicar na marca DOM; Esc fecha. O nome do modo de cartas é configurável.
- **Radar de mercado com imprensa:** relatos do jornalista Luis Showtana (paiN 2027: STEPZ, Rabelo e Tymbri), informados pelo titular, aparecem como **Rumor** com a fonte nomeada. Não mudam elencos: pela regra de elencos, só anúncio oficial confirma; com a URL da matéria passam a "Reportado".
- **Adversário sem "Reserva IA":** um clube com posição vaga contrata, antes da partida, o melhor agente livre real e ativo daquela posição (região do clube primeiro), pelas regras do mercado da IA. Fica registrado no save e aparece como notícia simulada. Nunca inventa jogador (integridade de elenco, 7398812487).
- **Adversários pelo vínculo do save:** o montador de adversários e a força dos elencos passam a usar `clubOf`, que respeita transferências gravadas; `clubOf` aceita id ou objeto (um objeto fazia todo clube parecer vazio). Adversário com elenco realmente incompleto no catálogo ainda recebe "Reserva IA": tarefa `adversario-incompleto` (integridade de elenco, 7398812487).
- **Comissão técnica com fotos:**
  - retratos do acervo local exibidos quando há evidência de identidade (time em comum ou mesma região), inclusive Tockers;
  - casos ambíguos ficam sem foto.
- **Escudos:**
  - o escudo oficial aparece sempre que existir em `logos/` (estrutura preservada);
  - onde falta o arquivo, entra um escudo provisório próprio rotulado, com a sigla do time e cor coerente com o nome;
  - o card "Próxima VS" usa o mesmo escudo do restante do jogo.
- **Botão Jogar:** com escalação incompleta, a ação principal vira "Completar escalação" / "Escalar time" e leva ao Elenco; Simular fica inativo.
- **Menu horizontal:** cabe em 1280 px sem cortar abas.
- **Auditoria visual de todos os registros:** `tools/visual-audit.mjs` gera `docs/dev/VISUAL-AUDIT.md`.
- **Ferramentas de captura e teaser:**
  - `tools/shots.mjs`: capturas limpas;
  - `tools/teaser.mjs`: teaser com frames reais e trilha WebAudio original;
  - `tools/feature-poster.mjs`: imagem com todos os recursos e o status honesto de cada um.
- **Determinação do titular registrada** em `CLAUDE.md` e `docs/handoff/DECISOES.md`: identidade competitiva real preservada; build neutra só como alternativa.

### Adicionado (2026-12-04)
- **Servidor de salas (prova de conceito, laboratório):** salas públicas e privadas, convites, "Pronto" só com as cartas guardadas no servidor, partida executada uma única vez no servidor, replay para os dois jogadores e resultado mantido após reinício. Login apenas de teste, local; não é o login oficial nem está publicado.
- **Laboratório Linux:** testes do servidor rodam no CI em Ubuntu; script de VM privada (VirtualBox, só 127.0.0.1).
- **Salas (protótipo):** lobby com sala pública ou privada, entrada por código, convite e confirmação antes de travar o elenco, mais amistoso com resultado imutável.
  - Ainda **sem servidor online**: a tela diz isso.
  - O modo de teste local é rotulado como "não é multiplayer".
  - Amistosos não dão recompensa nem mexem na carreira.
### Corrigido (2026-12-04)
- Jogadores transferidos na carreira deixavam de contar para o novo clube nas previsões e na escolha de adversários.
- A barra de abas não cobre mais o topo ao rolar.
- "Selva" em todo o jogo.
- Escudos da DOM Arena com 3 letras maiúsculas.
- Texto apagado com contraste AA.
- Sem caixa vazia na Arena antes da primeira narração.
### Corrigido (2026-12-03)
- **Duas abas no mesmo save:** a aba desatualizada não sobrescreve mais o progresso da outra.
  - O jogador recebe um aviso, o progresso dessa aba fica numa cópia de segurança e, ao recarregar, o jogo continua do save mais recente.
  - Uma aba esquecida aberta não expulsa mais as outras cópias.
### Adicionado (2026-12-03)
- **Ferramentas internas:**
  - instruções comuns dos agentes (`docs/handoff/AGENTES.md`);
  - filtro de segredos e dados pessoais antes de publicar no PR (`tools/pr-post.mjs`);
  - leitor de revisões com GEMINI-REVIEW e MUSE-REVIEW.
### Alterado
- **Nova carreira:** o jogo não começa mais sozinho na paiN.
  - Você escolhe o clube por região, liga e busca, vendo uma ficha com elenco real, comissão técnica, títulos e dificuldade simulada.
  - Nada é salvo antes da confirmação.
  - "Nova carreira" nas Configurações usa o mesmo seletor e pode ser cancelada.
- **Mercado:** a busca filtra enquanto você digita, ignora acentos e combina com posição, situação (agentes livres) e região. O botão "Limpar" zera os filtros.
- **Ultimate Team:** clicar numa carta já revelada abre a ficha da carta, sem novo pacote nem custo.
- **Central:** o destaque de evolução compara potencial e nota de todo o elenco, mostra a margem (+N) e avisa quando o elenco está perto do teto.
- **DOM Arena:**
  - clicar ao lado de um marcador da linha do tempo também salta para aquele momento;
  - o placar separa inibidores derrubados no total dos derrubados agora, porque o motor os restaura.
- **Saves:**
  - cópia de segurança confirmada antes de reiniciar ou importar;
  - restaurar a cópia mais antiga não a apaga mais;
  - cópias corrompidas são recusadas.
- **Demo privada:** atalho na Área de Trabalho que abre o último build aprovado em todos os testes, offline.
- **Acessibilidade:** contraste WCAG AA verificado nos tokens e foco de teclado sempre visível.
- **DOM Arena (placar V5):** o placar mostra a vantagem de ouro com barra de divisão, torres e inibidores derrubados, dragões (com Alma), Barões e o tempo restante dos bônus de Barão e Ancião, tudo lido do estado real do motor.
- **Abertura do jogo:** a interface DOM definitiva já vem no primeiro carregamento, com um indicador leve "Carregando sua carreira…"; acabou o flash da interface antiga NEXUS. Se algum arquivo falhar, aparece um aviso com "Recarregar", e o save não é tocado.
- **DOM Arena (piloto V5):** a barra de progresso ganhou marcadores de transmissão com os momentos reais da partida: abates (lutas agrupadas), torres, inibidores, dragões, Barão e Arauto, nas cores de cada lado. Clicar num marcador volta o replay a 4 s antes do lance.
- **Responsividade:** sem barra horizontal de 360 a 1920 px e com zoom de 125% em todos os fluxos jogados; menu em faixa mostra que continua e traz o item ativo para a vista.
- **Ponte WhatsApp:** primeiro pareamento real concluído; o chat próprio endereçado por LID passa a ser reconhecido.
- **Ponte WhatsApp:** identidade por conexão, destino só no chat do titular, instância única e verificação do escopo do token.
- **Desenvolvimento:** inventário de PI gerado, pacote de continuidade (handoff) e backup validado.
- **Desenvolvimento:** o QR de pareamento abre sozinho numa janela local; playbook privado de propriedade intelectual.
- **Desenvolvimento:** leitura completa das revisões do PR (paginação e cursor); a ponte WhatsApp ganhou o gate pré-pareamento: códigos fechados no diagnóstico, identidade por ID no canal, token estreito, segredos retidos e horário estrito.
- **Desenvolvimento:** a ponte WhatsApp aceita o chat "Mensagem para você" identificado por LID e ignora mensagens anteriores ao início da ponte.
- **Desenvolvimento:** a ponte WhatsApp sincroniza a fila com o canal privado do GitHub (issue #2), removendo números de telefone antes do envio.
- **Desenvolvimento:** ponte WhatsApp com diagnóstico sanitizado das desconexões, versão web atual, regra do 9º dígito e recusa em terminal de administrador; a fila prioriza o WhatsApp.
- **Desenvolvimento:** fila priorizada de entregas, histórico da regressão e relatório de ciclos (DOM Turbo).
- **Desenvolvimento:** ponte WhatsApp com número cifrado (DPAPI), execução isolada e protocolo do canal privado; pareamento segue bloqueado.
- **Desenvolvimento:** piloto local da ponte WhatsApp (não oficial, autorizado pelo titular) com allowlist, validação, limite, kill switch e fila durável; ainda não pareado.
- **Desenvolvimento:** monitor local somente leitura do ciclo (fora do jogo) e plano da ponte WhatsApp para aprovação.
- **Academy:** clubes com Academy de vínculo documentado (T1, Nongshim RedForce, MVK Esports) veem os jogadores dela no Elenco e podem chamá-los ao principal ou devolvê-los.
- **Academy e equipes extintas:** vínculos de Academy só por organização documentada na Leaguepedia; equipes extintas ficam fora da divisão de acesso.
- **Desenvolvimento:** piso de memória de 1 GB com verificação de paginação e pausa; regressão com cache por hash do código; índice de arquivos e símbolos gerado.
- **Temporada:** mostra a participação documentada da equipe em First Stand, MSI e Worlds 2026, com fonte.
- **Ligas Tier 1 de outras regiões:** LCK, LPL, LEC, LCS e LCP também usam os participantes documentados de 2026. As demais equipes da região jogam a divisão de acesso simulada.
- **Auditoria:** inclui a comissão técnica (possíveis duplicidades e vínculos a revisar), e o tier de cada equipe passa a vir só dos jogadores do lineup.
- **CBLOL 2026:** agora com as 8 equipes dos splits regulares; as convidadas de showmatch saíram. O CBLOL 2027 aparece como pendente (torneio de promoção sem resultado).
- **Auditoria do catálogo:** relatório só de leitura com integridade de IDs, tier derivado das ligas dos jogadores e conflitos com a participação documentada.
- **Temporada:** quem joga o CBLOL enfrenta só participantes documentados (base 2026, rotulada). Equipes de outras divisões, Academy incluídas, jogam uma divisão de acesso simulada e não entram mais no CBLOL.
- **Complexo V5:** campus redesenhado como ilha de esports original, com arena octogonal (palco de LED, mesas das equipes, torcida), malha viária conectada, prédios de estilos distintos, marcadores flutuantes e chuva noturna. Mesmos dados e ações; o V4 continua como rollback.
- **Comissão técnica só com profissionais reais:** candidatos fictícios gerados foram removidos da carreira; vagas sem profissional real elegível ficam abertas; fictícios de saves antigos viram legado sem salário nem efeito e são removidos pelo usuário sem custo.

### Adicionado
- **Peneiras:** abra peneiras com olheiros e vagas, faça partidas-teste, monte a shortlist e convide talentos fictícios para a base; o potencial é revelado aos poucos. Todas as avaliações são simuladas.
- **Delegação pela comissão real:** com treinador contratado, o treino delegado segue limiares definidos pelo nível simulado dele, e a decisão diz quem decidiu.
- **Promoção de jogador a treinador:** jogadores do elenco com 100+ jogos documentados podem virar treinador de desenvolvimento, sem rescisão.
- **Propostas à comissão técnica real** (só na carreira, termos simulados): liberação fictícia ao clube para empregados, nenhuma proposta para situação desconhecida, contraproposta, renovação e interesse rival fictício.
- **Tela Comissão técnica:** base real CBLOL/Academy (não verificada) com busca, filtros, perfil com atributos simulados e histórico com fonte, comparação de até 3 pessoas; a comissão fictícia contratável aparece na mesma tela.
- **Comissão técnica real (etapa 2):** coletor CBLOL/Academy no CI a partir da Leaguepedia, por pedido em arquivo; vínculos não verificados, nenhum agente livre inferido. Atributos simulados seguem as funções documentadas.
- **Gate RELEASE-SECURITY** (`docs/security/`) e **kit de divulgação** não publicado (`docs/marketing/`).
- **DOM Premium V4** (direção aprovada pelo responsável):
  - Central nova: palco, manchete, placar de transmissão, titulares em grupo, coluna editorial com dados do jogo, modos ilustrados e letreiro;
  - navegação horizontal no lugar do menu lateral;
  - pré-jogo no mesmo padrão;
  - Elenco com palco, cartões de lane e cartões de jogador;
  - Mercado com busca em destaque, linhas de jogador e Radar CBLOL 2027 (dados reais, rotulados como não verificados);
  - retratos com carregamento preguiçoso;
  - Mensagens com palco e contadores (não lidas, decisões pendentes, promessas);
  - Complexo com moldura noturna em volta do mapa;
  - draft, partida ao vivo, pós-jogo e DOM Arena na paleta noturna, sem estouro lateral no celular;
  - Patrocínios com palco de reputação e propostas;
  - Ultimate Team na paleta noturna com destaques dourados;
  - Temporada com palco, classificação com zona de playoffs, próximas rodadas, resultados e histórico;
  - correção dos retratos que cobriam o botão Simular;
  - painel clássico montado só quando aberto.
- **Base de comissão técnica real** (`staff-base.js`): situações de vínculo com fonte obrigatória e atributos simulados com nível de confiança. Por enquanto vazia.
- **Benchmark de interface** (`tests/bench/ui-perf.mjs`) e orçamento de desempenho no ROADMAP.
- **Base de elencos versionada** (`roster-base.js`), com status CONFIRMADO, REPORTADO, RUMOR ou NÃO VERIFICADO e fonte obrigatória para confirmações. Por enquanto vazia.
- **Fluxo da partida persistente**: a etapa (ao vivo / pós-jogo) fica no save (s.matchFlow) e sobrevive a recarregar; saves antigos e valores corrompidos tolerados; resultado gravado uma única vez.
- **Tela piloto visual V3** (reprovada e substituída pela V4): Central densa com cartão de próxima partida, JOGAR dourado e SIMULAR rápido, titulares em cartas altas, entrosamento, mensagens, classificação e faixa de rodadas; barra superior com o clube em destaque e caixa; pré-jogo no mesmo padrão.
- **Uma só entrada de partida**: menu, barra superior, Central, campus e atalhos levam ao fluxo único; o Draft Lab legado saiu do menu (código mantido); modo rápido no pré-jogo (draft automático e simular sem assistir).

### Corrigido
- **CI remoto vermelho** (regression): determinism.test.mjs gerava um diff de ~10 GB nos casos negativos e derrubava o runner; agora aponta só o primeiro caminho divergente (pico 227 MB). Heap do Node limitado a 1,5 GB no CI.
- **CI remoto vermelho** (live-demo) e bug real à noite: a camada de iluminação do campus engolia os cliques nos prédios a partir das 17h (runner em UTC).
- **Menu lateral v2**: ícones de linha próprios, estado ativo refinado, selo de mensagens dourado e botão Recolher (trilho de 76 px só com ícones, preferência local). A dedicatória virou um cartão dourado e, com o menu recolhido, um brasão D.
- **Mapa da DOM Arena mais legível**: rótulos de rotas, Barão, Dragão, selvas e bases fora das rotas; plataformas das bases; legenda abaixo do mapa. Narração com "na selva" e "na base".
- FEATURE-COMPARISON: benchmark atualizado (myriftmanager.com como concorrente direto; anunciado × observado × testado).
- **Fluxo único da partida**: Pré-jogo → Draft → Partida (DOM Arena ao vivo na mesma tela) → Pós-jogo, sem toast que revele o placar; só um draft concluído inicia a partida, e o duplo clique é ignorado. A DOM Arena pelo menu passou a ser um replay rotulado que abre pausado.

### Corrigido
- **Retratos ausentes ou quebrados**: silhueta própria com iniciais ("Sem retrato autorizado"); a falha de carregamento mantém o espaço, ganha borda âmbar e é registrada em window.NEXUS_PHOTO_FAIL.
- Cronômetro do draft parava de rodar só ao recarregar; agora para ao sair da tela.
- **Retratos da Central**: moldura 4:5 com a foto inteira (contain, alinhada embaixo, fundo verde do clube); sem corte, esticamento ou zoom.
- **Cartas UT**: posição TOP/JGL/MID/ADC/SUP legível em selo de alto contraste.

### Adicionado
- **Campus vivo (v2)**: DOM Arena no centro com anel viário e 11 prédios (Gaming House, Casa do treinador, Centro de análise, Sala de scrims, Sede e diretoria, Imprensa, Escritório, Clínica, Mercado, Loja oficial, Museu). Arrastar para mover, zoom por botões ou roda, centralizar, focar no prédio, relógio. Selecionar um prédio abre painel lateral sem sair do mapa, com dados reais do save, a ação existente e interior em pixel art (loja e museu animados; troféus do museu = títulos reais). O que o motor não simula aparece como Indisponível (receita/estoque da loja, expansão do museu, lesões, olheiros, feed de imprensa). Pedestres e carros são decoração rotulada: animação CSS limitada, pausada fora de vista ou em aba oculta, parada no modo leve ou com movimento reduzido.
- **Complexo em pixel art própria**: campus desenhado em código (tiles de 8 px, sem arquivos de imagem) com avenidas, calçadas, faixas de pedestre, praça com brasão DOM em mosaico, prédios com telhado, janelas, porta e placa, DOM Arena oval com arquibancadas e telão, estacionamento, árvores, canteiros, postes e pessoas paradas. À noite, janelas e postes acendem. Cenário estático (sem movimento decorativo). Rótulos sobre os telhados; o mapa deixou de chamar E.sponsorInfo (leitura direta, sem alterar o save).
- **Central redesenhada**: faixa do clube com campanha, posição, forma (últimos 5), entrosamento e reputação simulada; próxima partida com chance estimada e atalhos; os 5 titulares com foto, overall, moral, cansaço, evolução e potencial (clique abre o perfil); calendário, classificação com seu time destacado, mensagens novas e resumo do clube (saldo, folhas, patrocínios, delegação). Selo com iniciais quando a equipe não tem logo. O painel clássico continua disponível, recolhido.
- **Ultimate Team redesenhado**: lobby com carta destaque, overall do squad e contagem por raridade; montagem do squad sobre um mapa de rotas com escolha por posição e "Escalar os melhores"; coleção com filtros por posição e raridade e indicador de repetidas; abertura de pacote com cartas viradas, revelação uma a uma, "Revelar tudo"/"Pular" e destaque da melhor carta. Molduras próprias e distintas para Bronze, Prata, Ouro, Elite (brilho) e Flash (iridescente); movimento reduzido respeitado. Mesmas regras e ações de antes; só moedas virtuais.
- **Mercado realista, fase 1 — negociação em etapas**: sondagem, proposta ao clube (contraproposta pela média acima de 85% do pedido; 3 recusas encerram e bloqueiam nova sondagem por 28 dias), salário com o atleta (+15% se chegar como reserva; prazo influencia) e registro. Regras explicadas na tela, sem sorte; prazo de 14 dias; até 5 negociações abertas; mensagens na Inbox. A proposta direta continua disponível.
- Mensagens da comissão técnica: contrato terminando (14 dias antes), salário atrasado e saída do profissional chegam à Inbox uma única vez, sem repetir ao recarregar. Novo ponto de extensão E.inboxSources para outros módulos.
- **Comissão técnica contratável**: treinador de desenvolvimento (desenvolvimento semanal até +18%) e preparador físico (até −2 de cansaço por jogador a cada dia de treino), com nível, salário semanal, luvas, rescisão, contrato de 180 dias e saída após 2 semanas de salário atrasado. Candidatos fictícios e rotulados, renovados a cada 28 dias. Sem ninguém contratado, os resultados do jogo são idênticos aos de antes.
- **Saves e cópias de segurança**: camada de persistência própria (localStorage + espelho IndexedDB). Recupera automaticamente a cópia mais recente se o save principal sumir, corromper ou falhar por cota; cópias automáticas ao abrir o jogo (antes de migrações), antes de importar, reiniciar ou restaurar; painel em Configurações para restaurar ou baixar. Falhas de gravação agora aparecem na tela.
- `tools/mem-guard.mjs`: verificação de memória livre antes de etapas pesadas; a Live Demo não abre o navegador sem margem.
- **Comissão e simulação**: treino e escalação podem ser delegados à comissão técnica (regra de treino explicada: descanso se cansados, posição se pouco adaptados, senão mecânica); o treino nunca é obrigatório. Simular próxima partida, semana, mês, temporada ou 1, 5, 10 e 20 anos, sempre partida a partida pelo motor, com barra de progresso, cancelamento, autosave a cada 5 partidas, resumo e paradas configuráveis (mensagem que pede resposta, nova proposta de patrocínio, início dos playoffs, fim da temporada). Atalho "Simular" na Central.
- **Complexo do clube**: mapa isométrico original com Gaming House, Sala de scrims, DOM Arena, Centro de análise, Escritório do técnico, Diretoria, Sala de troféus, Departamento de mercado e Loja; cada prédio abre a tela correspondente e mostra dados do save (titulares, próximo adversário, mensagens novas, propostas, rodada e títulos). Iluminação de dia, entardecer e noite pelo relógio do aparelho (só visual). Lista de atalhos abaixo do mapa; prédios acessíveis por teclado.
- **DOM Arena**: personagens com corpo próprio (sombra, pernas, tronco na cor do time, arma por função) e retrato do campeão como cabeça; passada só durante deslocamento entre zonas, golpe e impacto só em abates reais, corpo caído enquanto morto. Ícones próprios de itens (SVG por família) no lugar das duas letras. Aviso de que as trajetórias entre zonas são interpoladas.
- **Draft alternado**: fotos e nomes dos titulares adversários visíveis desde o início; o campeão de cada um continua oculto até o fim.
- **NEXUS Inbox (fase 2)**: mensagens com respostas que mudam a moral dos jogadores no motor. Reserva pede minutos a cada 4 partidas (prometer titularidade em 3 partidas: +5 se cumprida, −10 se quebrada; ou explicar: −3); conversa de renovação (prometer: +4/−8; recusar: −2); entrevista após três derrotas (assumir a responsabilidade: titulares +2; apontar erros: pior nota −4, demais +1). Promessas em aberto visíveis na caixa de entrada. Cada efeito é aplicado uma única vez e decidido pelo código, não pelo save.
- **NEXUS Inbox (fase 1)**: tela Mensagens com lista e leitura, filtros (todas, não lidas, arquivadas, categorias), busca, ler todas, arquivar/restaurar, marcar como não lida. Mensagens nascem de eventos reais do save (relatório de cada partida, propostas de patrocínio, contratos perto do fim, mercado simulado da IA, playoffs e fim de temporada), com IDs estáveis, sem duplicar ao recarregar, limite de 150 e conteúdo simulado rotulado. Contador de não lidas no menu.
- **Central**: faixa com próxima partida e chance simulada, calendário das próximas rodadas, mensagens novas e resultados da liga.
- **Shell DOM Esports Manager**: marca original (coroa geométrica e monograma D), barra superior com rodada, data, próximo adversário e ação principal; menu lateral agrupado (Carreira, Competição, Ultimate Team, Sistema) com rótulos, dicas e atalhos 1–9; tecla ? lista atalhos; slogan e dedicatória ao DOM. Navegação superior duplicada removida. Nomes internos, chaves de save e IDs inalterados.
- `arena-model.js`: lógica de replay da DOM Arena testável sem navegador.
### Corrigido
- Auditoria de determinismo: nenhum caminho de jogo chama mais Math.random. A rolagem antiga de treino foi removida do núcleo (o efeito dela já era sempre revertido); partidas de Ultimate Team e pacotes recebem a semente; o id de carta usa um contador do save em vez do relógio. As verificações de parada da simulação leem o estado sem alterá-lo, e a Inbox sincroniza também após dias de treino.
- Desempenho: o planejador de draft memoriza termos puros dentro de cada busca; cada partida ficou ~2,6× mais rápida (≈850 → ≈320 ms no Node), com resultado idêntico (mesmo hash de save).
- Determinismo de saves: a rolagem antiga de treino (Math.random) deixava um objeto vazio e uma ordem de chaves dependente da sorte depois da reversão; a mesma sequência de jogo podia gerar saves diferentes.
- Páginas curtas (draft antes de começar) ficavam centralizadas verticalmente com grande vão no topo.
- DOM Arena: partida decidida por desempate aos 60 min não mostra mais Nexus destruído; renascimento usa o instante exato registrado pelo motor; KDA do HUD vem do mesmo feed do placar (coerente em cada abate e após replay).
- `live-demo.cmd`: parênteses não escapados dentro do bloco IF causavam "foi inesperado neste momento".
- **Draft de transmissão**: placar e série no topo, emblemas, cronômetro regressivo de 30 s (ao zerar o treinador escolhe), bans com retratos riscados, colunas com foto dos jogadores e arte do campeão travado, grade com retratos de todos os campeões, filtros por posição, busca, recomendações do treinador com motivos (conforto, counter, sinergia, flex), análise de counters e sinergias ao passar o mouse e histórico de escolhas. Botão "Jogar na DOM Arena".
- `champion-art.js`: retratos compartilhados (Data Dragon carregado pelo navegador, com monograma de reserva).
- **DOM Arena**, dedicada ao DOM: partida em mapa 2D com os 10 campeões (retratos), movimento pelas zonas reais de cada minuto, frente das rotas pelas torres reais, abates com tempo exato, multi-kills, team fights, ACE, objetivos, quedas de torres e inibidores, Nexus; HUD de transmissão (placar, foto, vida, nível, KDA, ouro, itens), narração, câmera de destaque, linha do tempo para replay, velocidades 0,5x a 8x e som sintetizado opcional.
- Motor de partida: alma do dragão, Dragão Ancião, perfis de jogador a partir de estatísticas reais, notas 0–10 e MVP.
- **Draft alternado** na ordem oficial de torneio (3-3 bans, picks 1-2-2-1, 2-2 bans, 4 picks), lado azul ou vermelho, IA que bane seus campeões de conforto e responde com counter e flex picks; posições da IA ocultas até o fim; composição adversária travada na partida.
- **NEXUS Live Demo** (`live-demo.cmd`): navegador visível joga sozinho com cursor, cliques e painel de controle (iniciar, pausar, continuar, velocidade, reiniciar); save de teste isolado; relatórios com funcionalidades aprovadas/reprovadas, erros, desempenho e capturas; recarrega a mesma aba a cada build.
- Tela **Patrocínios e evolução**: reputação do clube, três cotas (master, camisa, parceiro), propostas, pagamento semanal, bônus por vitória e por título. Marcas fictícias.
- Evolução semanal dos jogadores pela idade real (data de nascimento da base), potencial simulado, tempo de jogo, foco de treino, moral e perda de ritmo no banco. Gráfico das últimas semanas.
- Teste completo de Fearless BO5 e teste de evolução e patrocínios.
- Ponto de extensão `window.NEXUS_VIEWS` para telas de novos módulos.
- Documentação permanente: `CLAUDE.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `FEATURE-COMPARISON.md`, `TEST-REPORT.md`, `SUPPORT.md`, `SECURITY.md`, `DEPLOYMENT.md`, `DISASTER-RECOVERY.md`.

### Corrigido
- O save crescia sem limite (relatório completo de cada partida) e parava de salvar em silêncio depois de ~80 partidas.
- Dragões limitados a 4 por time; o Dragão Ancião nunca existia.
- Fearless na base demo travava no segundo jogo; agora o interruptor explica por que está indisponível.
- Treino de mecânica levava o elenco inteiro a 99 em meia temporada.
- Texto do interruptor Fearless agora descreve o comportamento real (série nos playoffs; ciclos de 3 jogos na fase regular).

### Segurança
- `referencias/` adicionada ao `.gitignore`.

## [0.4.2-exp] — 2026-12-01
- Playoffs regionais BO3/BO5, mercado de IA na virada da temporada, regressão integrada de partidas e saves, planejador de draft por busca em feixe, importação incremental da Leaguepedia. Detalhes em `MOTOR-0.4.2.md` e no histórico do git.
