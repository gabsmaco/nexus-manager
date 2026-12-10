# BETA-DECISION-01: briefing factual (Fase 1, sem conclusões de outros agentes)
Versão: HEAD 631811b, branch experimental; instruções dos agentes v2.1 (d10048f). Preparado pelo Claude em 2026-12-04. Mission id: BETA-DECISION-01-GEMINI.

## Pedido do titular
Qual é a maneira mais rápida de lançar o BETA completo do DOM Esports Manager?
Requisitos obrigatórios:
1. modo carreira completo e jogável;
2. Ultimate Team com multiplayer real: lobby, criação de salas e convites (não exige tempo real durante a partida);
3. DOM Arena com simulação visual;
4. infraestrutura online segura;
5. design competitivo e profissional;
6. custo adicional zero;
7. desenvolvimento contínuo do jogo definitivo depois do beta.
Publicação só com autorização expressa do titular.

## Estado atual (fatos verificáveis no repositório)
- **Plataforma:** site estático em JavaScript puro, sem dependências de runtime, publicado na Vercel; produção na branch main, intocada. Jogo em pt-BR.
- **Carreira (offline, no navegador):**
  - escolha de clube entre 262 equipes e 1.655 profissionais (base pública CC BY-SA);
  - elenco, treino, mercado em fases, patrocínios, comissão técnica real, academy, peneiras, mensagens com consequência;
  - draft alternado com Fearless; motor de partidas com feed; temporada com tabela, playoffs e nova temporada;
  - saves locais com espelho, cópias de segurança e proteção entre abas.
  - **Pendentes:** teste automatizado de temporada completa em várias seeds; carreira por região/Tier 2; ficha de clube; menu.
- **DOM Arena:** mapa 2D animado guiado pelos eventos reais do motor, com placar, linha do tempo clicável, replay, velocidade e pausa. **Pendente:** melhorias (V5).
- **Ultimate Team (protótipo offline):** abertura de pacote com revelação, raridades, coleção, squad de 5 posições, escalação automática, ficha da carta.
  - Partidas UT usam o motor antigo.
  - **Não há** contas, servidor, multiplayer, lobby nem salas.
  - **Pendentes:** contratos de domínio versionados; química/sinergia; competição contra IA.
- **Online:** **não existe backend.** Há só uma tarefa de planejamento de arquitetura ("server lite"). Nenhuma conta de serviço online foi criada.
- **Qualidade:** regressão offline com 49 suítes e Live Demo automatizada com 37 funcionalidades, ambas verdes. CI no GitHub Actions. Demo privada local promovida só com gates verdes.
- **Gates que bloqueiam publicação:**
  - **PI/jurídico:** retratos e escudos de origem a confirmar; política da Riot sobre jogos com PI dela; o nome "Ultimate Team" é um possível risco de marca.
  - **RELEASE-SECURITY.**
  - Os dois dependem do titular.
- **Restrições:**
  - um único desenvolvedor (Claude), trabalho sequencial (WIP=1);
  - máquina com 12 GB de RAM;
  - sem serviços pagos;
  - criação de contas e escolha de provedor dependem do titular;
  - sem dinheiro real, loot box paga ou pay-to-win;
  - LGPD.

## O que se pede ao Gemini
Parecer independente, só em texto e sem web, sobre:
- (a) o caminho mais rápido e seguro para o beta;
- (b) o que é essencial no beta e o que pode ir para atualizações posteriores, sob a ótica de UX e escopo;
- (c) os riscos de UX e design competitivo no lobby e nas salas do UT;
- (d) os obstáculos e as alternativas;
- (e) se a meta é realista e o que reduziria o prazo sem perder qualidade.

Conteste premissas frágeis. Use no máximo 3 recomendações priorizadas, com aceite verificável, e a rubrica P0/P1/P2 da v2.1. Marque inferências.
