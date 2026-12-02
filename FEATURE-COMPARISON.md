# Comparação de funcionalidades — NEXUS Manager × LoL Manager (TransferLoL)

Atualizado em 2026-12-02, commit c8c4911 da branch `v0.4.2-match-engine`.

## Método e limites

- **Referência analisada:** o pacote local `referencias/NEXUS_V12_*.zip` (6 arquivos, 16.109 entradas, ~263 MB), uma cópia do site de referência capturada em 2026-12-01. Ele traz HTML, bundles JS minificados (`manager`, `model`, `simWorker`, `main`), CSS, JSONs de dados (`snapshot`, `titles`, `rumores`, `x-posts`, `game/champions|pro|items|kits|skills`), 1.281 retratos, 212 logos, 15.150 arquivos de VFX, música, sons e fontes.
- **Como foi lido:** só listagem dos ZIPs e extração dos arquivos de texto para `referencias/_analise/` (ignorado pelo git). **Nenhum script da referência foi executado.** As funcionalidades foram mapeadas pelos ~800 textos de interface em português dentro do bundle `manager`, pelos nomes dos módulos e pelo formato dos JSONs.
- **O que isso NÃO prova:** a profundidade real de cada sistema da referência. Um texto de interface mostra que a função existe, não como ela é calculada. Por isso a coluna de status usa **"não verificado"** sempre que a comparação dependeria de jogar a referência.
- **Direitos:** nada do código, CSS, sons, VFX, fontes empacotadas ou textos da referência foi copiado para o NEXUS. As implementações abaixo são próprias. A pasta `referencias/` está no `.gitignore` e não pode ser publicada.

Legenda: **=** equivalente · **+** NEXUS superior · **−** NEXUS inferior · **✗** ausente no NEXUS · **?** não verificado

## Matriz

### Partida e simulação
| Funcionalidade | Referência (evidência) | NEXUS hoje | Status |
|---|---|---|---|
| Simulação minuto a minuto | `simWorker` em Web Worker; "Gráfico da partida", diferença de ouro | Motor próprio em `engine.js`: ouro, farm, XP, abates, torres, inibidores, Nexus | ? |
| Mapa | 3D com relevo, modelos, câmera livre/luta/automática, ou 2D (three.js) | Grafo abstrato de 9 zonas, replay por minuto | − |
| Efeitos visuais de habilidades e dano na tela | 15 mil arquivos de VFX, números de dano, crítico | Não há | ✗ |
| Objetivos (dragões elementais, alma, Ancião, Barão, Arauto, Vastilarvas) | Textos para todos | Dragão, Barão e Arauto com buffs aproximados; sem alma, Ancião, Vastilarvas nem elementos | − |
| Itemização | `items.json`, builds | Adaptativa por ameaça física/mágica; nomes reais só com acervo importado | ? |
| Táticas de partida | "Composição de early/late", conselhos táticos | 5 estratégias selecionáveis | ? |
| Narração e reações | Comentários de "torcida", manchetes, notícias falsas de redes sociais | Log de eventos simples | − |
| Velocidade de replay | — | Pausa e 1x/2x/4x | ? |
| Determinismo/semente para testes | Não visível | Sim, coberto por testes | + |

### Draft
| Funcionalidade | Referência | NEXUS hoje | Status |
|---|---|---|---|
| Picks e bans alternados contra a IA | "Adversário escolhendo…", 1º/2º pick, lado azul/vermelho | Bans manuais; o draft da IA é recalculado como previsão, sem ordem alternada real | − |
| Fearless em séries | "já usados na série" | Bilateral, por série nos playoffs; **BO5 completo validado** em `tests/fearless.test.mjs` | = |
| Nível do campeão no patch (S/A/B/C) | Ordenação por tier, notas do patch | Não há | ✗ |
| Conforto do jogador no campeão | "Conforto nos campeões", treino de pool | Pool histórico com peso de amostra | = |
| Counter picks e matchups | "Rotas em que o campeão leva vantagem" | Matchups e sinergias com amostragem, com acervo importado | ? |
| Composições salvas | "Comp salva… marcados com ★" | Não há | ✗ |
| Análise de comp | "Análise da comp", "Dano de um tipo só" | `draftProfile`: estilo, AP/AD, linha de frente | = |
| Draft Diário (modo extra) | Sim | Não há | ✗ |

### Gestão
| Funcionalidade | Referência | NEXUS hoje | Status |
|---|---|---|---|
| Contratos, salários, renovação | Sim, multa rescisória definida pelo usuário | Contratos, folha semanal, renovação, dívida | − (sem multa) |
| Negociação | Contraproposta, recusa, moral −10/−12, concorrência de clubes | Negociação simples | − |
| Leilão de jogadores | 3 dias, vários lances | Não há | ✗ |
| Empréstimos | Até fim do split/temporada, taxa, pedidos de IA | Não há | ✗ |
| Base / time trainee | Peneira por split, jogadores gerados, renomear | Não há | ✗ |
| Comissão técnica | Analista, auxiliar, estrategista, olheiros | Não há | ✗ |
| Scouting | Olheiro, relatório em N dias, potencial escondido | Potencial visível direto | ✗ |
| Evolução por idade | Jovens +50%, veteranos 27+ caem, "enferrujando" | Treino aleatório de +1; sem idade | − |
| Moral, química, rachas no elenco | Rachas, mágoa, tensão, eventos de vestiário | Moral e fadiga básicas por partida | − |
| Bootcamp | Por região, custo, efeito no potencial | Não há | ✗ |
| Patrocínios | Master, camisa, parceiro; propostas | Não há | ✗ |
| Finanças | Fluxo mensal, previsão 6 meses, investimento, loja, dividendos ao dono, demissão por dívida | Ledger, folha, dívida, premiação | − |
| Diretoria e demissão do técnico | Expectativa, reputação, propostas de outros clubes | Não há | ✗ |
| Regra de importados/residência | Naturalização, vaga de importado | Campo de residência existe, sem regra | ✗ |
| Mudança de posição | — | Proficiência por posição com histórico | + |

### Competições
| Funcionalidade | Referência | NEXUS hoje | Status |
|---|---|---|---|
| Liga regional | Várias ligas reais (CBLOL, LCK, LEC, LPL, LFL, VCS…) | Pontos corridos em turno e returno, até 8 times da região | − |
| Playoffs | Chave superior/inferior, dupla eliminação | Top 4, semis BO3, final BO5 | − |
| Fase suíça | Sim | Não há | ✗ |
| Internacionais (MSI, Mundial, First Stand) | Sim | Não há | ✗ |
| Promoção/rebaixamento | Série de Promoção MD5 | Não há | ✗ |
| Copa do Mundo de seleções | Convocação | Não há | ✗ |
| Histórico de temporadas e troféus | Salão de troféus, dinastias | Arquivo das últimas 12 temporadas | − |
| Mercado de IA entre clubes | "times da IA trocaram titular" | Mercado de IA com orçamento simulado na virada da temporada | = |

### Dados reais
| Funcionalidade | Referência | NEXUS hoje | Status |
|---|---|---|---|
| Base Leaguepedia (CC BY-SA) | `snapshot.json` (CBLOL Split 2, 8 times) | Base real com 44+ times, IDs preservados, sincronização incremental com controle de rate limit | + (amplitude) |
| Histórico de carreira e títulos reais | `titles.json` | Histórico por posição e transferências verificadas | = |
| Rumores e redes sociais | `rumores.json`, `x-posts.json` | Não há (e não deve copiar postagens de terceiros) | ✗ |
| Distinção real × simulado | Parcial | Explícita nos créditos e no modelo de atributos | + |

### Plataforma
| Funcionalidade | Referência | NEXUS hoje | Status |
|---|---|---|---|
| Contas e saves na nuvem | Login, 2 vagas por conta | Só `localStorage` | ✗ |
| Multiplayer/ranking | "Dispute a liga contra outros técnicos", ranking | Não há | ✗ |
| Indicação com recompensa | RP e gift cards por indicação | Não há (e não está planejado: risco de mecânica predatória) | n/a |
| Painel de admin e sugestões | "Erros e sugestões (só administradores)" | Não há | ✗ |
| Notas de atualização | Sim | Não há na interface | ✗ |
| Ultimate Team (cartas) | Não encontrado | Pacotes, raridades, escalação de cartas | + |
| Modo sandbox | Não encontrado | Sim | + |
| Testes automatizados e CI | Não visível | 6 suítes em GitHub Actions | + |

## Resumo

- **Onde o NEXUS já empata ou supera:** determinismo e testes, Fearless BO5 validado, amplitude da base Leaguepedia, distinção real × simulado, mudança de posição, Ultimate Team, sandbox.
- **Maiores lacunas, em ordem de impacto no jogo:** (1) draft alternado de verdade; (2) evolução por idade e scouting; (3) patrocínios e finanças mensais; (4) comissão técnica, base e empréstimos; (5) formatos de competição (suíço, dupla eliminação, internacionais); (6) contas e saves na nuvem; (7) mapa visual.
- A ordem de execução fica no [ROADMAP.md](ROADMAP.md).
