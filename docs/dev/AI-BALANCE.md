## Relatório de equilíbrio da IA (item O): 200 partidas IA × IA, mesmo overall (78), tática equilibrada

- Lado azul vence: 103/200 = 51.5% (IC 95%: 45-58%). Esperado sem viés: 50%.
- Duração média: 36.4 min (mín 27, máx 46). Abates por partida: 34.9.
- Campeões distintos escolhidos: 86. Os 5 mais escolhidos: Ryze 7.1%, JarvanIV 5.8%, Ezreal 5.4%, AurelionSol 5.0%, Gragas 4.3% (de 2000 escolhas).

### Táticas: vitória do azul (linha) contra o vermelho (coluna), 40 partidas por célula

| azul  vermelho | balanced | aggressive | objectives | split | scaling |
|---|---|---|---|---|---|
| **balanced** | 52.5% | 72.5% | 25.0% | 27.5% | 45.0% |
| **aggressive** | 52.5% | 62.5% | 32.5% | 32.5% | 62.5% |
| **objectives** | 42.5% | 47.5% | 25.0% | 15.0% | 40.0% |
| **split** | 65.0% | 72.5% | 45.0% | 47.5% | 80.0% |
| **scaling** | 52.5% | 45.0% | 25.0% | 27.5% | 35.0% |

- Média de vitória por tática do azul (contra todas): split 62%, aggressive 49%, balanced 45%, scaling 37%, objectives 34%.
- Maior vantagem média: **split** (62%); menor: **objectives** (34%). Diferença: 28 pontos.

### Espelho: mesma tática nos dois lados (300 partidas cada). Fora de 50% = viés de lado

| tática | azul vence | IC 95% | leitura |
|---|---|---|---|
| balanced | 50.7% | 45-56% | sem viés detectável |
| aggressive | 51.7% | 46-57% | sem viés detectável |
| objectives | 23.3% | 19-28% | **viés de lado** |
| split | 55.0% | 49-61% | sem viés detectável |
| scaling | 53.0% | 47-59% | sem viés detectável |

_Só relatório: nenhuma regra, peso ou dado foi alterado. Ruído esperado por célula com 40 partidas: cerca de ±15 pontos (IC 95%)._

## Achados (para decidir; nada foi alterado)
1. **Viés de lado confirmado na tática `objectives`:** no espelho (mesma tática, mesmo overall) o lado azul vence só 23,3% (IC 19-28%) em 300 partidas; o vermelho vence cerca de 77%. As demais táticas ficam em 50-55%, sem viés detectável. A causa não foi investigada: é uma assimetria do motor entre os lados quando a tática pesa em objetivos e visão (provável interação com a ordem do draft, em que o vermelho escolhe depois do primeiro bloco do azul, ou com a ordem de resolução dos objetivos). Mudar isso altera resultados de saves existentes e do determinismo, então depende de decisão e de teste de regressão dirigido.
2. **Tática dominante:** `split` vence em média 62% contra todas as outras; `objectives` 34%. A diferença de 28 pontos entre a melhor e a pior tática indica que a escolha tática não é equilibrada (a pior perde de todas, inclusive no espelho como azul). Com 40 partidas por célula o ruído é de cerca de ±15 pontos, então a matriz mostra tendência, não valor exato; o ranking split > aggressive/balanced > scaling > objectives se repete nas linhas.
3. **Viés de lado geral com tática equilibrada:** azul 51,5% (IC 45-58%), sem viés detectável.
4. **Diversidade do draft:** 86 campeões distintos em 2 000 escolhas; o mais escolhido (Ryze) tem 7,1%. Sem monopólio.
5. **Duração:** 36 min em média (27-46), 35 abates por partida, plausível.

Reproduzir: `node tools/ai-balance.mjs --n 200 --md docs/dev/AI-BALANCE.md` (determinístico, cerca de 4 min).
