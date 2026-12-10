# Avisos de terceiros

O **código próprio** do DOM Esports Manager é de Gabriel, todos os direitos reservados (arquivo `LICENSE`). Este documento lista o que **não** é dele e as licenças de cada item. Onde a origem exata não está documentada, está escrito.

| Item | Onde | Licença / origem | Observação |
|---|---|---|---|
| **three.js** | `vendor/three/` | MIT, © 2010-2024 three.js authors (texto em `vendor/three/LICENSE`) | Distribuído com o jogo. |
| **Draco (decodificador de geometria)** | `vendor/three/addons/libs/draco/` | Apache License 2.0, © Google (texto integral em `vendor/three/addons/libs/draco/LICENSE`) | Arquivos `draco_decoder.wasm` e `draco_wasm_wrapper.js`. |
| **game-icons.net** | `ui-icons.js` (5 ícones de posição: top, jungle, mid, adc, sup) | CC BY 3.0, https://game-icons.net | Traçado no formato do game-icons.net. **Autor exato de cada ícone: a confirmar**; até lá o crédito é ao site. |
| **Dados de times, jogadores e campeonatos** | `real-*.js`, `leaguepedia-data.js`, `event-data.js`, etc. | [Leaguepedia](https://lol.fandom.com/wiki/League_of_Legends_Esports_Wiki), CC BY-SA 3.0 | Dados adaptados. A cláusula "compartilhar igual" vale para os **dados derivados**; **não** foi decidido que ela alcance o código. Pendência para advogado (ver `docs/business/`). |
| **Calendário e resultados** | `tools/`, dados sincronizados | PandaScore, plano gratuito, conforme os termos do serviço | Sem redistribuir o token. |
| **Ícones de campeões** | carregados em tempo de execução de `ddragon.leagueoflegends.com` | Data Dragon, Riot Games | Não ficam no repositório. O navegador do jogador contata o servidor da Riot. League of Legends e Riot Games são marcas da Riot Games, Inc. |
| **Escudos, logos e fotos de jogadores e comissão** | `logos/`, `photos/` (hospedados na build, fora do Git) | Marcas e imagens de terceiros; origem por arquivo em `docs/business/media-provenance*.json` | Uso nominativo; **origem não documentada para parte dos arquivos**. Nada é oferecido sob licença do projeto. Pedido de remoção: página de contato. |
| **Firebase (login e salas)** | carregado do CDN do Google (`gstatic.com`) | Google, Apache-2.0 / termos do Firebase | Não é redistribuído no repositório. |
| **Música** | crédito: Soundridemusic | **Licença a confirmar** | Crédito exibido na página de contato. |
| **Efeitos sonoros do trailer** | fora do jogo (material de divulgação) | Mixkit, licença do site | **Texto da licença a confirmar** antes de qualquer uso público. |

## Aviso da Riot Games
DOM Esports Manager é um projeto de fã, não é endossado pela Riot Games e não reflete as opiniões da Riot Games nem de quem produz ou administra League of Legends. League of Legends e Riot Games são marcas ou marcas registradas da Riot Games, Inc.

## Como pedir remoção ou correção
Pela página de contato do jogo (`contato.html`), assunto "Denúncia/Remoção".
