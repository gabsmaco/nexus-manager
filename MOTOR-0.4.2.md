# NEXUS 0.4.2 — motor experimental

Implementação própria: draft adversário com atribuição de posições, familiaridade, sinergias heurísticas, bans e Fearless bilateral; simulação por minuto com ouro, farm, abates, assistências, objetivos e torres. Sem bundles ou mídia de terceiros adicionados.

Testes determinísticos em memória: {
  "demo": {
    "teams": 3,
    "games": 200,
    "errors": 0,
    "wins": 147,
    "losses": 53,
    "averageMinutes": 32.5,
    "averageKills": 27.2,
    "capped": 0,
    "validationCases": 1
  },
  "real": {
    "teams": 44,
    "games": 200,
    "errors": 0,
    "wins": 116,
    "losses": 84,
    "averageMinutes": 30.5,
    "averageKills": 25.3,
    "capped": 0,
    "validationCases": 2
  }
}.

Limitações: adversário é uma previsão recalculada, não um draft alternado; não há combate por habilidade, itemização, visão, pathfinding ou equivalência com outro jogo. Aos 60 minutos há desempate probabilístico explicitamente registrado. Economia e estatísticas são simuladas. Ultimate Team mantém motor anterior. Produção preservada para revisão visual e testes de navegador.
