# Pausa para falar com o coach (MSG-134, 10/12): decisão do método e estimativa de esforço
Só planejamento. Nada implementado, nada publicado.

## Como o jogo funciona hoje (por que isto não é só um botão)
`E.simulate` calcula a partida INTEIRA de uma vez e já grava o resultado (histórico, dinheiro, tabela da temporada). A Arena apenas reproduz os snapshots por minuto. Logo, uma decisão no minuto 18 só vale se a partida for recalculada com ela, e o resultado só pode ser gravado DEPOIS da última decisão. Isso exige separar "calcular" de "gravar" na partida de carreira.

## Decisão: como calcular o % e as 5 opções
**Escolha: tabela pré-calculada a partir do motor completo + modelo do % atual, sem simular ao vivo.**
- Ferramenta `tools/coach-table.mjs` (offline, determinística): roda milhares de partidas, e em cada uma, num minuto de pausa (8, 14, 20, 26, 32), troca a postura para cada uma das 5 e registra o desfecho. Guarda, por (minuto, faixa de vantagem de ouro/torres/objetivos, postura atual, postura escolhida), a taxa de vitória. Sai um arquivo pequeno (JSON) lido pelo jogo.
- Em jogo: o % de agora vem de um modelo logístico ajustado nos mesmos dados (ouro, torres, dragões, abates, minuto, força relativa). O % de cada opção é o % de agora + o efeito medido da tabela para aquela situação. Mostra como **estimativa com margem** ("41% → 47%, ±6").
- **Por que não simular o resto da partida ao vivo:** (1) custo: a partida inteira leva ~320 ms; 5 posturas x 20 rodadas = vários segundos, travando a tela ou exigindo Web Worker; (2) risco de vazar o futuro real se a semente for a mesma; (3) usar sementes derivadas resolve o vazamento, mas não o custo. A tabela responde em menos de 1 ms, é determinística, não consome o RNG principal e funciona em celular fraco.
- **Calibração (critério de aceite):** comparar as estimativas com a taxa real em 200 partidas novas e reportar o erro. Se o erro passar de ~8 pontos, aumentar a tabela, não mudar o método.
- A matriz tática x tática (`docs/dev/tactic-matrix.json`) serve de checagem de sanidade do efeito médio, não de fonte principal (ela ignora o estado da partida).

## O que o motor precisa ganhar
1. `decisions=[{t,side,tactic}]` na simulação: no minuto `t` a postura do lado muda (`strat` e a tática lida por minuto hoje são fixas). Sem decisões, o caminho é idêntico (o teste de impressão digital continua igual).
2. Partida de carreira em duas fases: calcular (pendente, não grava) → decisões (recalcula da mesma semente com as decisões) → gravar ao fim. Salvar o plano de decisões no save para recarregar não desfazer.
3. Arena: pausa (2 por partida, a partir do min 8, 6 min de intervalo), painel do coach com 5 opções, contador, "sugestão do analista" com o motivo. IA do rival com as mesmas informações observáveis (liga ao m124-4). "Por que perdi?" cita as pausas. Salas: "pausa indisponível" (sem servidor).

## Esforço (estimativa, em etapas do tamanho do trabalho de hoje; não é promessa de prazo)
| Etapa | Conteúdo | Tamanho | Risco |
|---|---|---|---|
| F1 | Decisões no motor + teste "sem pausa = hash idêntico" + determinismo com pausa | pequena-média | baixo |
| F2 | `tools/coach-table.mjs` + modelo do % + calibração (horas de CPU, um processo por vez) | média | médio (tempo de máquina) |
| F3 | Partida de carreira em duas fases (calcular/gravar), migração de save, retomar após recarregar | **grande** | **alto** (mexe em histórico, dinheiro, tabela) |
| F4 | Arena: pausa, painel, 5 opções, contador, celular, acessibilidade, sem piscar | média | médio |
| F5 | IA do rival + "Por que perdi?" + passo na Live Demo + testes de navegador | média | médio |
Total: **5 etapas, cerca de 4 a 6 ciclos de trabalho**, com a F3 como a mais arriscada (começo por ela só depois de F1 e F2 verdes).
Ordem na fila: P2, depois da limpeza pública e antes do chat (MSG-134).

## Fora do escopo agora
Salas de 2 pessoas, regras reais da LCK (o jogo não afirma nenhuma), qualquer alteração do balanceamento.
