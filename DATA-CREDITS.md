# Créditos e licença dos dados
Dados competitivos e históricos adaptados da base fornecida de 2026-11-30T18:00:26.719Z, que declara origem [Leaguepedia](https://lol.fandom.com/wiki/League_of_Legends_Esports_Wiki) sob [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Atribuição aos colaboradores da Leaguepedia. Os arquivos de dados adaptados permanecem sob CC BY-SA 3.0 na medida em que sejam legitimamente licenciados. [Política de direitos autorais](https://lol.fandom.com/wiki/Leaguepedia:Copyrights). A coleta foi intermediada pelo TransferLoL. Não se redistribuem código, CSS, sons ou outros recursos do jogo. Retratos fornecidos pelo usuário e cuja autorização de uso e publicação foi confirmada pelo usuário podem ser hospedados no NEXUS; demais imagens permanecem opcionais e locais. Nomes e posições observadas de campeões são referências factuais da base fornecida (origem declarada OP.GG, patch 16.22); atributos e estimativas de dano são heurísticas simuladas próprias do NEXUS. A base é histórica, não uma escalação atualizada ao vivo. Histórico de equipes não comprova posições anteriores. Sem associação oficial com as equipes, a Riot Games ou a Leaguepedia.

## Imagens de campeões
Retratos de campeões na DOM Arena vêm do Riot Games Data Dragon, carregados diretamente pelo navegador do jogador (não são copiados nem redistribuídos pelo NEXUS), conforme a política de conteúdo de fãs de League of Legends. NEXUS Manager não é endossado pela Riot Games e não reflete as opiniões da Riot Games. Revisar esta base legal antes de qualquer monetização.

## Elencos 2027 (base versionada)
`roster-data.js` é gerado por `tools/sync-rosters.mjs` a partir das tabelas TournamentRosters e RosterChanges da [Leaguepedia](https://lol.fandom.com/wiki/League_of_Legends_Esports_Wiki), sob [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), com atribuição aos colaboradores da Leaguepedia.
- Toda entrada coletada fica como **não verificada**. Só vira **confirmada** por revisão com o anúncio oficial do clube ou da liga, com link e data.
- Rumores e reportagens nunca formam o elenco inicial de uma carreira.
- A coleta é manual, roda no CI em lotes de até 5 times, com 12 s entre requisições e sem nova tentativa automática.

## Comissão técnica (base de profissionais)
`staff-data.js` é gerado por `tools/sync-staff.mjs` a partir das tabelas TournamentRosters e RosterChanges da Leaguepedia (CC BY-SA 3.0), com atribuição aos colaboradores.
- **Fatos coletados:** um vínculo aberto aparece como "empregado (não verificado)". Sem vínculo aberto, a situação é "desconhecida", nunca "livre".
- **Confirmações:** só a revisão com anúncio oficial marca uma pessoa como verificada.
- **Salários:** salários reais não são importados.
- **Atributos:** são simulados pelo jogo e rotulados como tal.

`event-data.js` é gerado por `tools/sync-events.mjs` a partir da tabela TournamentRosters da [Leaguepedia](https://lol.fandom.com/wiki/League_of_Legends_Esports_Wiki), sob [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), com atribuição aos colaboradores. Registra só inscrições por página de evento, com data de coleta e link. Não é confirmação oficial: temporadas futuras ficam como pendentes, e nenhum resultado é inferido.

`team-org-data.js` é gerado por `tools/sync-teams.mjs` a partir da tabela Teams da [Leaguepedia](https://lol.fandom.com/wiki/League_of_Legends_Esports_Wiki) (OrganizationPage, IsDisbanded, RenamedTo), sob [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), com atribuição aos colaboradores. Vínculos de Academy saem só de organização documentada, nunca do nome.

## Ícones dos cartões da Central
Os seis ícones dos cartões de modo vêm de [game-icons.net](https://game-icons.net) (pacote `@iconify-json/game-icons`), licença [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), mudamos só a cor.

- Por **Lorc**: `crested-helmet` (Elenco), `trade` (Mercado), `stone-tower` (Complexo).
- Por **Delapouite**: `gps` (DOM Arena), `card-joker` (Ultimate Nexus), `trophy-cup` (Temporada).

## Ícones do menu e das posições (game-icons.net, CC BY 3.0, só a cor muda)
- Autor **lorc**: `cog`.
- Autor **delapouite**: `bow-arrow`, `card-joker`, `checkered-flag`, `door`, `fast-forward-button`, `gps`, `sword-brandish`, `trophy-cup`, `whistle`.
- Autor **lorc**: `castle`.
- Autor **lorc**: `archery-target`, `cash`, `crossed-swords`, `envelope`, `magic-swirl`, `paw-print`, `shield-reflect`, `stone-tower`, `trade`.

## Paletas por time (cores de identidade pública)
- `team-kits-data.js` e `team-palette.js`: apenas fatos de cor (camisa, detalhe, escudo) escritos à mão a partir da identidade pública dos clubes. Nenhuma imagem, logo, arte de camisa ou patrocinador de terceiros no repositório; o contraste (mínimo 4,5:1) e a ausência de dourado são calculados e testados.
- Crédito indicado pelo titular: **@ratotolol**, pela referência dos infográficos de elencos e identidade dos times que orienta esta camada. Os dados dele não foram copiados para o repositório; qualquer uso futuro dos infográficos passa por atribuição e pela regra de duas fontes independentes.
