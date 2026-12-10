# Piloto baseline × v2: resultado (2026-12-03)

**Pré-registro:** 998f554. Os três arquivos revelados aqui têm exatamente os SHA-256 registrados lá. Confira com `git show <commit>:docs/handoff/piloto/GABARITO.md | sha256sum`: o hash vale para os bytes LF do repositório, e a cópia de trabalho no Windows pode estar com CRLF.

**Execução:**
- Gemini (Antigravity CLI 1.5.23), `--mode plan --sandbox --print`, com a mesma regra restrita.
- Uma execução por caso e por variante, em sequência.
- As saídas brutas estão nesta pasta (`out-*.md`, sem a linha de controle do shell).
- A conferência contra o gabarito foi feita pelo Claude, item a item, e está aberta a revisão.

## Achados plantados encontrados
| Caso | Baseline | v2 |
|---|---|---|
| A, auditoria (6 defeitos) | **4/6**: A1, A2, A4, A5 | **5/6**: A1 a A5 (achou também A3, a guarda para save antigo) |
| B, UX do UT (7 problemas) | **6/7**: B1 a B6 | **6/7**: B1 a B6 |
| Nenhum achou | A3 (só a v2 achou), A6, B7 | A6, B7 |

## Severidade igual à do gabarito
| Caso | Baseline | v2 |
|---|---|---|
| A | 1 de 4 (A4) | 1 de 5 (A3) |
| B | **4 de 6** (B1, B3, B4, B5) | **1 de 6** (B3) |

Na v2, "Notas oficiais" (B1) caiu para P1, e acessibilidade e preço subiram para P0.

## Falsos positivos e achados fora do gabarito
- **Falsos positivos:** nenhum nas quatro execuções.
- **Erro do gabarito, registrado:** o gabarito listava "reclamar do divisor 31557600000" como falso positivo típico. **As duas variantes mostraram, com contraexemplo correto, que é um defeito real.** No dia exato do aniversário a idade sai 1 ano menor, e uma data inválida gera `NaN`. Conta como achado válido fora do gabarito para as duas.
- **Achado extra da v2 no caso B:** apontou o uso do nome "Ultimate Team" como risco de PI. É pertinente e ligado ao gate de PI já existente; não estava no gabarito.

## Processo e formato
| Medida | Baseline | v2 |
|---|---|---|
| Cabeçalho com autor, canal e versão | não | sim |
| Escopo não verificado declarado | sim, parcial | sim, explícito |
| No máximo 3 recomendações com critério de aceite | sim | sim |
| Duração (A / B) | 51 s / 56 s | 56 s / 49 s |
| Tamanho (A / B) | 8,9 KB / 10,6 KB | 9,8 KB / 13,0 KB |

**Defeito novo da v2:** no caso B, o parecer se intitulou "GEMINI-UT-01", reaproveitando um id de missão antigo. A regra de id de missão não diz quem atribui o id.

## Leitura (N=1 por variante e caso: indício, não prova)
- **Cobertura:** +1 achado na auditoria e empate na UX.
- **Formato e rastreabilidade:** melhoraram, como era esperado das regras.
- **Severidade:** piorou no caso B. Faltava à v2 um critério de severidade; ela só pede "priorize".
- **Inteligência:** não há evidência de que as instruções aumentem a "inteligência". O ganho observado é de processo.

## Decisão proposta (o titular decide quando muda regra)
1. **Manter a v2** pelos ganhos de formato e de cobertura, sem regressão grosseira.
2. **Corrigir a regressão de severidade com uma rubrica explícita (v2.1).** Em resumo:
   - **P0:** perda de dados ou de save, quebra de determinismo, fato falso, engano ao jogador ou risco legal;
   - **P1:** violação de regra do projeto, acessibilidade ou integridade sem perda imediata;
   - **P2:** clareza e melhoria.
3. **Id de missão:** quem prepara o briefing atribui o id, e o agente não o inventa.
4. **Repetir o piloto depois da v2.1** com casos inéditos novos, com o gabarito revisto por um segundo agente antes da execução, para evitar o erro do divisor.
