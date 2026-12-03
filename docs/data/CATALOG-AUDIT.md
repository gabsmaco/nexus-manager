# Auditoria do catálogo (gerada por `node tools/audit-catalog.mjs --md`)

Só leitura: nada foi alterado. O tier de cada equipe vem do campo `league` dos jogadores atuais (Leaguepedia, CC BY-SA 3.0), nunca do nome. Equipes sem jogadores atuais ficam sem tier.

- Equipes: 262; jogadores: 1655.
- Por tier derivado: sem dado 29, Tier 1 56, Tier 2 177.

## Erros (precisam ser zero)
- IDs de equipe repetidos: 0
- IDs de jogador repetidos: 0
- Jogadores apontando para equipe inexistente: 0
- Problemas em `league-base.js`: 0

## Conflitos com a participação documentada
- {"team":"Dignitas","league":"LCS","year":"2026","issue":"participante documentado ausente do catálogo"}
- {"team":"Disguised","league":"LCS","year":"2026","issue":"participante documentado ausente do catálogo"}
- {"team":"CTBC Flying Oyster","league":"LCP","year":"2026","issue":"participante documentado ausente do catálogo"}
- {"team":"DetonatioN FocusMe","league":"LCP","year":"2026","issue":"participante documentado ausente do catálogo"}

## Equipes com jogadores de liga Tier 1 sem participação registrada na região
Com as inscrições coletadas (`event-data.js`, 64 páginas), sem inferir resultado:
- 9z Globant: CBLOL/2027 Season/Promotion
- Golden Lions: CBLOL/2027 Season/Promotion
- Fuego: sem inscrição coletada
- Solary: sem inscrição coletada
- University of California Irvine: sem inscrição coletada
- Valerion: sem inscrição coletada
- Oh My God: LPL/2026 Season/Split 1; LPL/2026 Season/Split 1 Playoffs; LPL/2026 Season/Split 2
- Ultra Prime: LPL/2026 Season/Split 1; LPL/2026 Season/Split 2
- Bilibili Gaming Junior: sem inscrição coletada

## Avisos (verificar na fonte; nenhum foi corrigido por inferência)
### Sem região (37)
- Golden Soul
- NebulaX
- Ownage Gaming Black
- paiN Gaming Academy
- Marere Academy
- IFSP Midas
- Clã NKZ Revengers
- Clã NKZ Raccoons
- KH Tech
- Team 300
- Kanji Esports KIN
- Cloud eSport
- regnum4games
- reGOLD eSport
- Croatian Flair x RLX
- MT1 Vision
- LOOKSMAXXER
- Neko Elite Kittens
- REH Gaming
- VfB x Engines Stuttgart
- Babos Gaming Academy
- Cumberland University
- Lund Esports Organization OGs
- Cheng Shiu Dragon
- HatTrick Gaming
- Daystar (Danish Team)
- TSV Hamelspringe Dorsch
- Inygon
- HOLDEN (North American Team)
- Kanji Esports AKA
- GWARDIAN BOX
- devils.one inStreamly
- Rich Gang Finland
- PCS Académie
- Emperors Bremen
- GD Esports
- Scald eSports

### Sigla compartilhada
- CLÃ: Clã NKZ Revengers, Clã NKZ Raccoons
- KAN: Kanji Esports KIN, Kanji Esports AKA
- REG: regnum4games, reGOLD eSport
- VFB: VfB eSports, VfB x Engines Stuttgart
- MT1: MT1 Vision, MT1 Esports
- PCS: Project Conquerors, PCS Académie

### Sem jogadores atuais
- Vivo Keyd Stars Academy
- Ilha das Lendas

## Organização e status (`team-org-data.js`, Leaguepedia Teams)
Vínculo de Academy só quando duas equipes compartilham OrganizationPage documentada e só uma é participante Tier 1. Nenhum vínculo vem do nome.
### Academy documentadas
- MVK Esports Academy → MVK Esports (Vikings Gaming (Organization))
- Nongshim Esports Academy → Nongshim RedForce (Team Dynamics (Organization))
- T1 Esports Academy → T1 (T1 (Organization))

### Extintas (IsDisbanded); ficam fora da divisão de acesso
- Vivo Keyd Stars Academy

- Equipes sem página encontrada na tabela Teams: 54.


## Comissão técnica (`staff-data.js`, 107 pessoas)
Histórico documentado nunca é apagado. Os itens abaixo pedem revisão na fonte; nada foi fundido nem alterado.
### EMPREGADO em equipe ausente do catálogo
- nenhum

### EMPREGADO em equipe sem jogadores atuais
- lp:ComaRoX → Ilha das Lendas

### Apelidos que diferem só por maiúsculas ou acentos (possível duplicidade)
- lp:lanterninho, lp:Lanterninho
- lp:Shaquinn, lp:ShaQuinn
