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

## Segunda etapa — combate abstrato e economia

Combate por eventos com arquétipos QWER, recargas, vida, morte e retorno, dano e assistência atribuídos aos participantes, XP e nível, compras de categorias genéricas, visão, inibidores e cinco estratégias selecionáveis. Os kits V12 serviram como referência de estrutura (recarga, alcance e categoria); não foram importadas fórmulas nem arquivos de terceiros. Itens e habilidades continuam genéricos, não equivalentes aos reais. A previsão pré-jogo permanece heurística. Testes de sintaxe e simulações em memória: {
  "demo": {
    "games": 100,
    "wins": 62,
    "kills": 1580,
    "minutes": 3219,
    "capped": 0,
    "casts": 17101,
    "items": 4460,
    "damage": 6334545,
    "errors": 0,
    "tactics": {
      "balanced": {
        "games": 20,
        "wins": 11
      },
      "aggressive": {
        "games": 20,
        "wins": 13
      },
      "objectives": {
        "games": 20,
        "wins": 13
      },
      "split": {
        "games": 20,
        "wins": 12
      },
      "scaling": {
        "games": 20,
        "wins": 13
      }
    },
    "averageKills": 15.8,
    "averageMinutes": 32.19
  },
  "real": {
    "games": 250,
    "wins": 154,
    "kills": 4039,
    "minutes": 7895,
    "capped": 0,
    "casts": 41563,
    "items": 10840,
    "damage": 15363869,
    "errors": 0,
    "tactics": {
      "balanced": {
        "games": 50,
        "wins": 32
      },
      "aggressive": {
        "games": 50,
        "wins": 50
      },
      "objectives": {
        "games": 50,
        "wins": 11
      },
      "split": {
        "games": 50,
        "wins": 23
      },
      "scaling": {
        "games": 50,
        "wins": 38
      }
    },
    "averageKills": 16.16,
    "averageMinutes": 31.58
  }
}. Ultimate Team permanece no motor anterior. Sem teste visual ou deploy de produção.

### Ajuste de frequência e cronologia

Corrigida reentrada após morte, sequência temporal de objetivos e frequência de encontros. Comparação das táticas com as mesmas equipes e sementes, sem alegar validação competitiva. Resultados: {
  "demo": {
    "games": 100,
    "wins": 72,
    "kills": 2355,
    "minutes": 3169,
    "capped": 0,
    "tactics": {
      "balanced": {
        "games": 20,
        "wins": 13,
        "averageKills": 23.4
      },
      "aggressive": {
        "games": 20,
        "wins": 16,
        "averageKills": 24.1
      },
      "objectives": {
        "games": 20,
        "wins": 16,
        "averageKills": 23.9
      },
      "split": {
        "games": 20,
        "wins": 12,
        "averageKills": 22.9
      },
      "scaling": {
        "games": 20,
        "wins": 15,
        "averageKills": 23.5
      }
    },
    "averageKills": 23.55,
    "averageMinutes": 31.69
  },
  "real": {
    "games": 200,
    "wins": 148,
    "kills": 4633,
    "minutes": 6182,
    "capped": 0,
    "tactics": {
      "balanced": {
        "games": 40,
        "wins": 29,
        "averageKills": 24.6
      },
      "aggressive": {
        "games": 40,
        "wins": 30,
        "averageKills": 24.5
      },
      "objectives": {
        "games": 40,
        "wins": 30,
        "averageKills": 23.8
      },
      "split": {
        "games": 40,
        "wins": 29,
        "averageKills": 20.8
      },
      "scaling": {
        "games": 40,
        "wins": 30,
        "averageKills": 22.2
      }
    },
    "averageKills": 23.16,
    "averageMinutes": 30.91
  }
}.

## Terceira etapa — acervo tático local

Importação opcional de três JSONs autorizados no ZIP V12 (ou arquivos individuais), persistência local, remoção, validação de tipos e limites, sem execução de código importado. Matchups e sinergias ajustados por amostragem (n/(n+200)); interpretação da taxa como taxa de vitória do primeiro campeão, ainda não homologada. Builds por posição e preços, com atributos de item estimados (não estão no acervo). Recargas por campeão, categorias aproximadas de escudo, controle, área, deslocamento e buffs, escalonamento, contagem de QWER, dano efetivo e escudos. Os dados históricos permanecem locais e não são redistribuídos. Testes com dados reais de elenco e catálogo, mas acervo tático sintético no formato V12; importação do ZIP e interface no navegador ainda não homologadas. Resultados: {
  "demo": {
    "fallback": {
      "games": 30,
      "wins": 19,
      "kills": 663,
      "minutes": 931,
      "capped": 0,
      "casts": 6745,
      "namedItems": 0,
      "shields": 0,
      "avgKills": 22.1,
      "avgMinutes": 31.03
    },
    "referenceFixture": {
      "games": 30,
      "wins": 14,
      "kills": 548,
      "minutes": 921,
      "capped": 0,
      "casts": 6599,
      "namedItems": 898,
      "shields": 347867,
      "avgKills": 18.27,
      "avgMinutes": 30.7
    }
  },
  "real": {
    "fallback": {
      "games": 60,
      "wins": 38,
      "kills": 1425,
      "minutes": 1892,
      "capped": 0,
      "casts": 13739,
      "namedItems": 0,
      "shields": 0,
      "avgKills": 23.75,
      "avgMinutes": 31.53
    },
    "referenceFixture": {
      "games": 60,
      "wins": 35,
      "kills": 1155,
      "minutes": 1853,
      "capped": 0,
      "casts": 13323,
      "namedItems": 1795,
      "shields": 640423,
      "avgKills": 19.25,
      "avgMinutes": 30.88
    }
  }
}.

## Quarta etapa — mapa tático e replay

Grafo original de nove zonas, movimento por adjacência, rotações, ganks e invasões; visão temporária por zona, presença local nos confrontos e objetivos, retorno à base e replay por minuto com ouro, abates, torres e posições. Atribuição de eliminação ao último golpe dentro do encontro. Não representa coordenadas físicas, IA contínua ou pathfinding do LoL. O replay é manual, não transmissão em tempo real. Testes em memória com motor base (sem acervo tático importado): {
  "demo": {
    "games": 60,
    "wins": 38,
    "kills": 1088,
    "minutes": 1926,
    "ganks": 513,
    "invasions": 96,
    "rotations": 9765,
    "snapshots": 1926,
    "capped": 0,
    "errors": 0,
    "avgKills": 18.13,
    "avgMinutes": 32.1
  },
  "real": {
    "games": 160,
    "wins": 106,
    "kills": 2772,
    "minutes": 4895,
    "ganks": 1493,
    "invasions": 264,
    "rotations": 24647,
    "snapshots": 4895,
    "capped": 0,
    "errors": 0,
    "avgKills": 17.32,
    "avgMinutes": 30.59
  }
}. Sem teste visual nem deploy de produção.

## Quinta etapa — decisões individuais e alcance

Seleção de alvos por vulnerabilidade, distância, proteção e papel, recuo persistente até base, redução de farm fora da rota, precisão e alcance aproximados, assistências por dano efetivo e objetivos disputados. Alcance usa distâncias discretas de 350/900 unidades; CC é um bloqueio abstrato de oito segundos, não duração oficial. Compras periódicas continuam abstraídas. Ajuste de frequência dos encontros. Testes em memória: {
  "demo": {
    "games": 30,
    "wins": 21,
    "kills": 886,
    "minutes": 931,
    "capped": 0,
    "retreats": 224,
    "recalls": 99,
    "contests": 216,
    "missedSpells": 3758,
    "blockedSpells": 0,
    "focus": 4581,
    "ganks": 241,
    "invasions": 44,
    "errors": 0,
    "avgKills": 29.53,
    "avgMinutes": 31.03
  },
  "real": {
    "games": 100,
    "wins": 65,
    "kills": 3209,
    "minutes": 3064,
    "capped": 0,
    "retreats": 655,
    "recalls": 325,
    "contests": 693,
    "missedSpells": 11537,
    "blockedSpells": 0,
    "focus": 14891,
    "ganks": 852,
    "invasions": 147,
    "errors": 0,
    "avgKills": 32.09,
    "avgMinutes": 30.64
  },
  "referenceFixture": {
    "games": 100,
    "wins": 68,
    "kills": 2179,
    "minutes": 3032,
    "capped": 0,
    "retreats": 602,
    "recalls": 249,
    "contests": 702,
    "missedSpells": 6282,
    "blockedSpells": 9077,
    "focus": 14685,
    "ganks": 868,
    "invasions": 173,
    "errors": 0,
    "avgKills": 21.79,
    "avgMinutes": 30.32
  }
}. O acervo tático usado no teste é sintético. Sem teste visual, sem publicação em produção.

## Sexta etapa — ondas, estruturas e buffs

Ondas agregadas por rota, consumo por farm e cerco; HP persistente de 11 torres, 3 inibidores com retorno após cinco minutos, e Nexus por lado. A destruição respeita a ordem da rota e exige inibidor aberto para atacar a base; vitória pelo HP zerado, salvo desempate explícito aos 60 minutos. Buffs próprios aproximados de dragão, Barão e Arauto, e dano defensivo não letal quando a onda é pequena. Estatísticas e replay mostram HP e ondas. Não são atributos oficiais; tropas não têm posições individuais e não há dano de torre letal ou buff específico por elemento. Testes em memória, acervo sintético no terceiro grupo: {
  "demo": {
    "games": 30,
    "wins": 16,
    "kills": 1119,
    "minutes": 1061,
    "capped": 0,
    "towers": 452,
    "inhibitors": 94,
    "barons": 71,
    "dragonStacks": 159,
    "structureDamage": 855232,
    "minionsSpawned": 81820,
    "towerDamage": 48235,
    "avgKills": 37.3,
    "avgMinutes": 35.37
  },
  "real": {
    "games": 100,
    "wins": 65,
    "kills": 3781,
    "minutes": 3279,
    "capped": 0,
    "towers": 1345,
    "inhibitors": 284,
    "barons": 197,
    "dragonStacks": 490,
    "structureDamage": 2588166,
    "minionsSpawned": 252220,
    "towerDamage": 146573,
    "avgKills": 37.81,
    "avgMinutes": 32.79
  },
  "referenceFixture": {
    "games": 60,
    "wins": 39,
    "kills": 1711,
    "minutes": 2099,
    "capped": 0,
    "towers": 846,
    "inhibitors": 188,
    "barons": 139,
    "dragonStacks": 305,
    "structureDamage": 1630330,
    "minionsSpawned": 161716,
    "towerDamage": 100831,
    "avgKills": 28.52,
    "avgMinutes": 34.98
  }
}.
