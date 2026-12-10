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

## Paletas por time (cores)
- Paletas inspiradas nas artes de **@ratotolol** (post "CBLOL 2027, janela de transferências", 09/12/2026), **medidas por nós** nos prints enviados pelo titular: só os valores hex dos 8 times do CBLOL (LOUD, paiN, LØS, FURIA, RED Canids, Fluxo W7M, Vivo Keyd, Leviatan). Nenhuma imagem, layout ou texto do post está no repositório.
- As demais paletas são **derivadas por regra** (`team-palette.js`) da cor dominante do logo local, lido uma vez por `tools/team-palettes.mjs` (só no PC/CI; os logos não estão no Git). O arquivo `team-palettes-data.js` guarda só hex e o tipo de ladrilho. Sem cor de marca confiável (ou tom dourado), o time fica em grafite neutro.
- As cores de camisa de `team-kits-data.js` são fatos de cor escritos à mão a partir da identidade pública dos clubes. Contraste mínimo de 4,5:1 e ausência de dourado são calculados e testados.
- As paletas das artes são interpretação artística do autor, não necessariamente a identidade oficial do clube; os elencos listados nas artes não são usados aqui (ver item 5.1, só como rumor rotulado).
