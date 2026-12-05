# Navegação da carreira: inventário e proposta (ux-dedup-nav)

Gerado em 2026-12-05 por `tests/browser/nav-inventory.mjs` sobre a build homologada (1118aa1). Nada foi removido nem renomeado; isto é o mapa para a consolidação gradual, que passa por Gemini (UX) e Muse (experiência) antes de mudar a interface.

## Menu lateral hoje (14 entradas)
| id | Rótulo | O que a tela mostra | Atalhos para outras telas |
|---|---|---|---|
| home | Central | dia, notícias simuladas do mercado, agenda | partida, mensagens, elenco, mercado, complexo, arena, UT, temporada |
| complex | Complexo | prédios clicáveis | elenco, comissão, partida, patrocínios, mensagens, mercado, UT, temporada, arena |
| inbox | Mensagens | caixa de entrada | — |
| roster | Elenco | jogadores, finanças e contratos, peneiras | — |
| market | Mercado | mercado global | — |
| crew | Comissão técnica | comissão contratada | — |
| sponsors | Patrocínios | contratos e propostas | — |
| staff | Simulação | quem cuida de cada área, avançar no calendário, custo da comissão | comissão |
| pickban | Partida | draft de torneio | — |
| arena | DOM Arena | replay da última partida | partida |
| league | Temporada | classificação, rodadas, resultados, histórico | partida |
| cards | Ultimate Team | squad, química, copa, pacotes, raridades | — |
| rooms | Salas | salas online (laboratório) | UT |
| settings | Configurações | nova carreira, sandbox, base de dados, acervos, saves | — |

## Duplicidades reais
1. **"Simulação" × "Comissão técnica":** a tela de simulação repete o custo da comissão ("Contratados · R$ 0 por semana") e a pergunta "quem cuida de cada área", que pertencem à comissão. O rótulo "Simulação" com id `staff` também confunde.
2. **Central × Complexo × menu:** três caminhos para os mesmos destinos (8 e 9 atalhos, mais as 14 entradas do menu). O complexo é escolha visual do produto, não erro, mas o menu poderia ficar menor.
3. **Partida × DOM Arena (resolvido, 7439052752):** a partida ao vivo acontece só na DOM Arena; Partida fica com preparação, draft e pós-jogo e, durante o jogo, mostra só o atalho para a Arena e "Pular para o pós-jogo" (`tests/match-screen-unified.test.mjs`, Live Demo).

## Proposta (consolidação gradual, sem remover módulos)
- **Agrupar o menu em 4 blocos com títulos:**
  - Clube: Elenco, Comissão, Patrocínios, Complexo;
  - Competição: Partida, DOM Arena, Temporada, Mercado;
  - Modos: Ultimate Team, Salas;
  - Sistema: Central, Mensagens, Configurações.
  - Mesmos ids e telas: saves, links e Live Demo continuam válidos.
- **Simulação (feito, 2026-12-05):** o menu agora diz "Delegar e avançar" (mesmo id `staff`). O painel de comissão continua na tela porque tem ações próprias (dispensar, remover legado) usadas pela Live Demo; não é só repetição.
- **Menu em blocos (já existia):** Carreira, Competição, Ultimate Team e Sistema (`ui-shell.js`, GROUPS).
- **DOM Arena:** continua no menu (homenagem ao DOM, requisito permanente); sem partida, mostra a última partida assistida ou um convite único para jogar.
- **Critério de aceite:** a Live Demo continua 51/51; nenhum id muda; capturas antes/depois; a Gemini revisa a hierarquia e o Muse, os rótulos.
