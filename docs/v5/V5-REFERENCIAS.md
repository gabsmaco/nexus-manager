# DOM Premium V5: referências estudadas e decisões por módulo

Pedido do responsável via CHATGPT-REVIEW 7362313670, 7362336376, 7362427910, 7362542116 e 7362707332.
- **Foco:** LoL é o foco absoluto; VALORANT, CS2 e PB servem só para detalhes pontuais.
- **Base preservada:** o V4 continua como linha de base e rollback.
- **Ativos:** sem cópia de ativos de terceiros; as referências ficam fora do Git, em `C:\Users\alice\DOM-Review-2026-12-02`.

## Inventário do pacote local (2026-12-02)
- `RELATORIO.csv`: 67 URLs processadas, 62 OK e 5 falhas. Não houve novo download nem tentativa de contornar bloqueios.
- **Pastas:**
  - `01-novas-imagens`: 104 arquivos (Tencent, broadcast, cliente, central, elenco, mercado, draft, arena, campus, UT, secundárias);
  - `00-referencias-locais`: 12, incluindo a captura noturna de campus;
  - `00-imagens-ja-disponiveis`: 17;
  - `01-estado-atual`: 12;
  - `99-comparacao-DOM`: 1.
- 62 imagens "OK" não significa 62 imagens homologadas visualmente. Abaixo estão só as que **de fato abri**.

## Complexo (piloto 1)
**Abertas e estudadas:**

| Arquivo | O que observei | Princípio adaptado |
|---|---|---|
| `00-referencias-locais/Campus-secundario/PRIORIDADE-campus-referencia-noturno.png` | ilha com contorno orgânico sobre o mar, estádio central octogonal com arquibancadas e telão, malha viária conectada com faixas, prédios de formatos e telhados distintos, postes com halo, chuva, marcadores flutuantes com ícone e rótulo só nos principais | ilha original com recorte em pixel, falésia e areia; arena de esports octogonal; anel interno + avenida octogonal + 4 eixos e píer; 11 estilos de prédio; marcadores com ícone e contador; rótulo sempre na arena e, nos demais, ao passar o mouse, ao selecionar ou com zoom ≥ 160% |
| `99-comparacao-DOM/DOM-complexo-atual.png` | prédios retangulares repetidos, arena oval genérica, rótulos grandes cobrindo o mapa | os rótulos grandes viraram marcadores; a arena virou estrutura detalhada |
| `01-novas-imagens/01-lol-manager-tencent/024-Tencent-gaming-house-treino.jpg` | hub do clube com marcadores flutuantes sobre os prédios e ação direta | marcadores com ícone próprio sobre cada prédio, com clique que abre o painel com dados reais |
| `01-novas-imagens/01-lol-manager-tencent/004-Tencent-combate.jpg` | mapa de partida com unidades por retrato, barras e painel de dano | anotado para o piloto Arena (ainda não aplicado) |

**O que é original:**
- todo o desenho (SVG em código);
- o layout da ilha;
- a arena com palco de LED, mesas azul e vermelha e bancada de narração;
- o escudo DOM e os ícones.

Nada foi copiado: mapa, sprites, marcas ou código.

**Antes/depois** (mesma resolução, 1366 px, mapa recortado), em `docs/v5/capturas/`:
- `complexo-v4-day.png` e `complexo-v4-night.png` (antes);
- `complexo-v5-day.png` e `complexo-v5-night.png` (depois).

**Desempenho** (`tests/bench/ui-perf.mjs 3 complex`, mesma máquina):

| Medida | V4 | V5 |
|---|---|---|
| Até utilizável | 764 ms | 738 ms |
| Heap | 14,5 MB | 12,1 MB |
| Nós DOM | 7 795 | 7 585 |
| Long tasks | 1 | 0 |
| Ativos essenciais | 682,2 KB gzip | 687,8 KB gzip (+5,6 KB) |

**Garantias:**
- **Cliques:** hit-test diurno e noturno sem falhas; luzes, chuva, sombra e tráfego não recebem cliques.
- **Celular:** sem overflow em 390 px.
- **Animação:** chuva e tráfego param em aba oculta, fora da tela, no modo leve e com movimento reduzido.
- **Dados:** os mesmos prédios, dados do save e ações do V4.
- **Rollback:** `localStorage['dom-campus-v4']='1'`.

**Pendente no Complexo:**
- interiores mais distintos;
- uniformes por calendário;
- torcida reagindo a dia de jogo;
- casa do manager.

## Próximos pilotos
- **Arena:** estudar `01-novas-imagens/05-arena`, `02-lol-broadcast` e as telas de combate da Tencent antes de mudar o terreno e o HUD.
- **Demais módulos:** só depois dos dois pilotos, um por vez, com capturas e benchmark.
