# Roadmap

Ordem definida pelo impacto no jogo e pelas lacunas em `FEATURE-COMPARISON.md`. Cada item só conta como concluído com teste executado e, quando houver interface, validação no navegador.

## Concluído
- [x] Fearless BO5 validado ponta a ponta (jogo 5 forçado, 50 campeões distintos) — `tests/fearless.test.mjs`
- [x] Guarda de Fearless para bases com poucos campeões (demo)
- [x] Evolução por idade real, potencial simulado, reputação e patrocínios — `career-growth.js`
- [x] Correção: treino de mecânica inflava elencos até 99
- [x] Matriz comparativa com a referência
- [x] Draft alternado com ordem oficial, IA de bans/picks (counter, flex, negação) e lock na partida — `draft-phase.js`
- [x] NEXUS Live Demo: navegador visível jogando sozinho, controles, relatórios, recarga por build — `live-demo/`

## Agora (prioridade VISUAL, definida pelo responsável em 2026-12-02)
1. **DOM Arena** — primeira versão entregue (mapa 2D próprio, 10 campeões com retratos, HUD com foto, vida, nível, KDA, ouro e itens, narração, abates, multi-kills, team fights, ACE, dragões, alma, Ancião, Barão, Arauto, torres, inibidores, Nexus, câmera de destaque, replay, velocidade, som opcional). Próximo: animação de combate mais rica (projéteis por tipo de campeão), farm visível por jogador, minimapa de visão, transições de entrada.
2. **Draft de transmissão** — primeira versão entregue (cronômetro, retratos, fotos, recomendações com motivos, counters/sinergias, histórico). Próximo: animação de pick em tela cheia, logos reais quando houver acervo autorizado. layout broadcast com fotos dos 10 jogadores, retratos de todos os campeões, logos, placar da série, cronômetro regressivo, filtros por posição, busca, counters, sinergias, recomendações do treinador e histórico de escolhas.
3. **Redesign premium** de toda a interface (dashboard, menu, elenco, cartas, perfil, mercado, calendário, classificação, finanças) com qualidade de jogo comercial.
4. **Escritório virtual** (central do técnico: e-mails, propostas, diretoria, comissão).
5. Depois do visual: scouting, finanças mensais, confirmar job `live-demo` no CI.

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
