# Auditoria: toda métrica deriva de evento do motor? (m124-3, MSG-124; 10/12)
Regra: "se não houve evento, não existe número". Leitura de código, sem executar o jogo. Itens marcados "não verificado" não foram abertos nesta passada.

| Métrica | Onde nasce | Veredito |
|---|---|---|
| Abates, mortes, assistências, dano, torres, dragões, barões, ouro final | contadores do `engine.js` (`scores`, `rows`) alimentados pelos eventos da simulação | derivada de evento |
| MVP | `engine.js` ~405: `kills*3+assists-deaths+damage/250` sobre os contadores do lado vencedor; depois `match-report.js` pode regravar com a nota | derivada de evento |
| Notas 0-10 por jogador | `match-report.js`: KDA, participação em abates, parcela de dano e visão (suporte) | derivada de contadores; **exceção:** soma fixa de +0,5 ao lado vencedor e −0,3 ao perdedor, que vem do resultado e não de evento. Já rotulada como "resumo da simulação, não nota oficial". |
| "Por que perdi?" | `match-why.js`: só ouro aos 15 min, dragões, barões, torres, visão, jogador com mais mortes e a estimativa pré-jogo, todos do relatório | derivada do relatório; a estimativa pré-jogo é rotulada como estimativa |
| Placar/ouro/relógio da Arena | snapshots por minuto e `report.feed` | derivada de evento; o texto de fim usa os minutos do relógio (S3) |
| Visão (`vision`, `wards`) | contadores do motor | contador do motor; **não verificado** se cada ward vem de um evento do feed |
| HUD de itens, nível, vida | `playerState` interpola snapshots por minuto entre dois pontos | **interpolação** entre snapshots reais, não evento; vida e nível entre minutos são estimados pela interpolação (a regra do projeto já proíbe movimento aleatório) |
| Previsão de resultado, potencial, reputação, patrocínio | simulados | sempre rotulados como simulados na interface |

## Ações
1. FEITO: a ficha de notas (ui-draft-phase.js) diz que a nota inclui um pequeno ajuste pelo resultado.
2. FEITO: `wards`/`vision` são contadores incrementados no laço da simulação (engine.js ~387, por sorteio determinístico do `rng` e prioridade de visão da tática); vêm do estado da simulação, não de dado externo.
3. Mostrar "interpolado" no tooltip de vida/nível da Arena (opcional).
Nenhum valor foi alterado nesta auditoria.
