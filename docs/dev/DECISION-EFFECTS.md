# Efeito das decisões (v1-decisoes)

Gerado por `node tools/decision-effects.mjs --n 200 --write` em 1b0c3d6. Cada decisão é jogada em **200 pares**: A e B partem do mesmo save e enfrentam a mesma partida semeada (mesmo rng por par); só a decisão muda. Diferença = vitórias de A menos de B por partida, com intervalo de 95% (aproximação normal das diferenças pareadas). Sem limiar inventado: os números são o resultado. Partidas simuladas pelo motor do jogo; não são previsão de partidas reais.

| Decisão | Vitórias A | Vitórias B | Diferença (IC 95%) | Pares discordantes | Previsão média A × B |
|---|---|---|---|---|---|
| Escalação no meio: titular atual (A) × reserva mais fraco do banco de dados (B) (Namiru 74 → Pauporter 66) | 140 (70,0%) | 99 (49,5%) | +20,5 p.p. (+12,0 p.p. a +29,0 p.p.) | 83 | 54,2% × 49,3% |
| Contratação: o suporte mais forte do banco de dados no lugar do mais fraco do elenco (A) × elenco atual (B) (Ceos 70 → Duro 80) | 175 (87,5%) | 140 (70,0%) | +17,5 p.p. (+10,0 p.p. a +25,0 p.p.) | 65 | 58,5% × 54,2% |
| Treino: 14 dias de mecânica (A) × 14 dias de descanso (B) | 150 (75,0%) | 145 (72,5%) | +2,5 p.p. (-2,2 p.p. a +7,2 p.p.) | 23 | 55,9% × 55,4% |
| Draft: planejador (campeões do repertório) (A) × campeões válidos fora do repertório (B) | 140 (70,0%) | 38 (19,0%) | +51,0 p.p. (+42,2 p.p. a +59,8 p.p.) | 132 | 54,2% × 43,1% |

Leitura: um intervalo que não cruza zero indica efeito da decisão nestas condições (adversário da rodada atual, elenco inicial da paiN Gaming). Um intervalo que cruza zero significa que o efeito não foi demonstrado com 200 pares, não que a decisão é inútil.

## Achados
- **Treino:** 14 dias de mecânica contra descanso deram +2,5 p.p., com intervalo cruzando zero. O efeito não foi demonstrado com 200 pares. É ponto de balanceamento para avaliar, não um defeito comprovado.
- **Calibração da previsão:** a previsão do motor subestima o resultado real.
  - escalação A: previsão 54,2
## Achados
- **Treino:** 14 dias de mecânica contra descanso deram +2,5 p.p., com intervalo cruzando zero. O efeito não foi demonstrado com 200 pares. É ponto de balanceamento para avaliar, não um defeito comprovado.
- **Calibração da previsão:** a previsão do motor subestima o resultado real.
  - escalação A: previsão 54,2%, vitórias reais 70%;
  - draft fora do repertório: previsão 43,1%, vitórias reais 19%.
  - É registrado para decisão, sem mudar o motor.
