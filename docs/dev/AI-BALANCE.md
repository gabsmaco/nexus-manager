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

## Depois do E0 (tática valendo para os dois lados), mesmo método, `node tools/ai-balance.mjs --n 200`
- **Espelho, 300 partidas por tática:** balanced 50,7%, aggressive 48,0%, objectives **49,3%** (antes 23,3%), split 50,0%, scaling 49,0%. Nenhuma com viés de lado detectável. A causa apontada na MSG-111 se confirmou: `rotate`, `fight`, `objective` e `pressure` liam só o lado azul.
- **Média de vitória por tática do azul:** split 59%, aggressive 53%, scaling 51%, balanced 50%, objectives 36% (antes 62/49/37/45/34). A diferença entre a melhor e a pior caiu de 28 para 23 pontos, mas `split` segue forte e `objectives` fraco: isso é desenho de tática (E3 e E4), não mais assimetria de código.
- **Nada existente muda:** com o vermelho em `balanced` (padrão da carreira), 120 de 120 partidas comparadas com o motor anterior saíram idênticas (resultado, abates, duração e eventos), e uma partida de carreira com a tática `objectives` também. Por isso `report.model` não foi alterado: só muda o resultado de quem usa uma tática do vermelho diferente de `balanced` (hoje só `squadMatch` e o relatório de equilíbrio). Teste: `tests/engine-tactic-symmetry.test.mjs`.

## Curva de força: diferença de rating → vitória (m124-5, MSG-124; 10/12)
Medida no motor completo, `node tools/strength-curve.mjs 200` (elencos espelho, mesma tática "balanced" nos dois lados, 200 partidas por ponto, sementes fixas, cerca de 8 min). Azul = o time mais forte (overall 75 + diferença contra 75).

| diferença de rating | partidas | vitória do azul | abates (azul × vermelho) | duração média |
|---|---|---|---|---|
| +0 | 200 | 53.5% | 17.9 × 16.2 | 36.4 min |
| +2 | 200 | 57% | 18.8 × 15.5 | 36.2 min |
| +4 | 200 | 66% | 19.7 × 14.6 | 36.1 min |
| +6 | 200 | 64.5% | 20.8 × 14.4 | 36.3 min |
| +8 | 200 | 74% | 22 × 12.8 | 36.1 min |
| +10 | 200 | 84% | 23.5 × 11.3 | 35.9 min |
| +15 | 200 | 89% | 25.7 × 9 | 35.2 min |

Leitura (ruído: ±7 pontos por célula com 200 partidas, IC 95%):
- **Diferença 0 dá 53,5%** para o azul: dentro do ruído de 50% (IC 47-60%), sem viés de lado detectável (coerente com o E0).
- **Sensibilidade:** +4 de rating ≈ 66%, +8 ≈ 74%, +10 ≈ 84%, +15 ≈ 89%. Degrau não monótono em +6 (64,5%) é ruído. A curva é mais íngreme que a de referência citada na MSG-124 para outro jogo (+4 ≈ 61%, +8 ≈ 67%), mas são esportes e escalas de atributo diferentes; **não é comparável e não valida nem invalida nada**. A comparação que importa é com dados reais de LoL (N2), ainda por fazer.
- **Duração quase não cai com a vantagem** (36,4 → 35,2 min em +15): o time forte não fecha o jogo mais cedo, só abate mais (25,7 × 9,0). Vantagem grande vira abates, não vitória rápida.
- **Caso 4×29 (S4, elencos 71 × 76, diferença média +5):** a curva prevê cerca de 65% de vitória e cerca de 20 × 14 abates. Um 4 × 29 está muito fora disso: não é a força média que explica, e sim variância extrema de uma partida ou bola de neve numa composição específica. Para decidir, reproduzir o caso (elencos e sementes da sala) e medir a distribuição de diferença de abates; fica para o N2.
- Nada foi alterado no motor.

## Matriz tática x tática (m124-4, 10/12; `node tools/tactic-matrix.mjs 80`, dados em `docs/dev/tactic-matrix.json`)
Vitória (%) da tática da LINHA contra a da COLUNA; elencos iguais (overall 78), 160 partidas por par com os lados trocados. Ruído por célula: cerca de ±8 pontos (IC 95%). A diagonal deveria dar 50%: sai entre 39% e 53%, o que mostra o tamanho do ruído e do efeito de composição dos elencos.

| linha \ coluna | balanced | aggressive | objectives | split | scaling |
|---|---|---|---|---|---|
| balanced | 38,8 | 48,8 | 61,9 | 32,5 | 45,6 |
| aggressive | 45,6 | 53,1 | 61,3 | 31,3 | 43,1 |
| objectives | 39,4 | 35,0 | 48,8 | 21,3 | 46,3 |
| split | 63,8 | 71,3 | 75,0 | 47,5 | 64,4 |
| scaling | 50,0 | 53,1 | 63,1 | 32,5 | 46,3 |

**Achado:** `split` (pressão lateral) vence todas as outras (64–75%) e só empata com ela mesma: é tática dominante depois do E0. Consequência para o treinador IA: o melhor contra-ataque a qualquer tática é sempre `split`, então um treinador "inteligente" escolheria sempre a mesma coisa, e a escolha tática do jogador deixa de ser uma decisão. Isso é um problema de balanceamento (multiplicador `push` 1,27 do split contra o custo de luta 0,83), não do treinador. Nada foi alterado no motor; mexer no `split` muda todos os resultados e exige atualizar o golden hash de propósito.

### Depois do rebalanceamento do split (ff4cbe5 + c2e989d; 10/12)
Mudança: `split` push 1,27 → 1,04; `objectives` fight 0,88 → 0,97. Mesma matriz (`tools/tactic-matrix.mjs 80`), dados novos em `docs/dev/tactic-matrix.json`:

| linha  coluna | balanced | aggressive | objectives | split | scaling | média vs outras |
|---|---|---|---|---|---|---|
| balanced | 38,8 | 46,3 | 62,5 | 39,4 | 45,6 | 48,4 |
| aggressive | 44,4 | 59,4 | 50,0 | 41,9 | 42,5 | 44,7 |
| objectives | 41,3 | 46,3 | 48,8 | 41,3 | 49,4 | 44,6 |
| split | 52,5 | 62,5 | 60,6 | 46,3 | 55,0 | **57,6** |
| scaling | 50,0 | 56,3 | 55,0 | 46,3 | 46,3 | 51,9 |

- **Alvo atendido:** nenhuma tática passa de 58% de média contra as outras (split caiu de 59–64% para 57,6%; antes do ajuste, de 64–75% por par). Contra pares isolados o split ainda passa de 58% (62,5% contra aggressive, 60,6% contra objectives), mas não contra todas; o ruído por célula é de cerca de ±8 pontos.
- **Espelho (300 partidas por tática, `node tools/ai-balance.mjs --n 200`):** balanced 50,7%, aggressive 48,7%, objectives 49,3%, split 49,0%, scaling 49,0%, todos dentro de 47–53%, sem viés de lado.
- **Média do azul contra todas:** split 53%, aggressive 52%, scaling 52%, balanced 49%, objectives 43%; diferença entre a melhor e a pior caiu de 23 para 10 pontos.
- A diagonal da matriz (38,8–59,4) NÃO mede viés de lado: mistura elencos diferentes por par. O espelho acima é a medida certa.
- Impressão digital do motor trocada de propósito em commit separado (c2e989d).
