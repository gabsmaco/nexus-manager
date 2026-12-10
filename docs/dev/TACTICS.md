# Táticas do motor: o que cada uma muda de concreto (m124-1 (c), MSG-124; 10/12)
Escrito a partir de `engine.js` (tabela `tactics` ~linha 165 e usos em `squadMatch`/`match`). Os mesmos parâmetros valem para os dois lados desde o E0 (3657d36): azul usa `s.tactic`, vermelho `s.redTactic` (omitido = `balanced`, idêntico ao motor anterior). Multiplicadores sobre o valor-base da tática equilibrada (1,00).

| Tática | Luta (`fight`) | Visão | Objetivo | Empurrar (`push`) | Outros efeitos |
|---|---|---|---|---|---|
| balanced | 1,00 | 1,00 | 1,00 | 1,00 | referência |
| aggressive | 1,22 | 0,90 | 0,95 | 1,04 | jungler prefere gank: 66% contra 49% (a partir do min 3) |
| objectives | 0,97 | 1,18 | 1,30 | 1,00 | jungler vai ao objetivo em 92% (contra 72%); laners e suporte vão ao objetivo a partir do min 5 com 74% |
| split | 0,83 | 1,02 | 0,92 | 1,04 | quem não é jungler não larga a rota lateral para pressionar torres a partir do min 15 |
| scaling | 0,82 | 1,04 | 0,98 | 0,92 | ritmo: penaliza o início (min < 15: −0,12) e favorece o fim (+0,15) |

Leitura:
- **Janela de rotação e prioridade de objetivo:** `objectives` e a regra de rotação do suporte; ainda não há prioridade de onda (E1).
- **Agressividade de gank:** só `aggressive` altera a chance (66% contra 49%).
- **Controle de visão:** o multiplicador de visão alimenta o sorteio de wards por minuto (`engine.js` ~387) e, pela diferença de visão, a pressão (`pressure`).
- Tática x composição (E4) e "por que perdi" citando a tática ainda não existem.
- Medição pós-E0 (espelho 300 por tática, 48–51%) em `AI-BALANCE.md`.
Valores atualizados após o rebalanceamento do split (ff4cbe5).
Esta tabela é documentação de leitura; se um parâmetro mudar, o teste `engine-golden-hash` falha e esta tabela deve ser atualizada junto.
