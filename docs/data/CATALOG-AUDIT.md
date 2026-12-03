# Auditoria do catálogo (gerada por `node tools/audit-catalog.mjs --md`)

Só leitura: nada foi alterado. O tier de cada equipe vem do campo `league` dos jogadores atuais (Leaguepedia, CC BY-SA 3.0), nunca do nome. Equipes sem jogadores atuais ficam sem tier.

- Equipes: 262; jogadores: 1655.
- Por tier derivado: sem dado 12, Tier 1 61, Tier 2 189.

## Erros (precisam ser zero)
- IDs de equipe repetidos: 0
- IDs de jogador repetidos: 0
- Jogadores apontando para equipe inexistente: 0
- Problemas em `league-base.js`: 0

## Conflitos com a participação documentada
- {"team":"CNB Legends","league":"CBLOL","year":"2026","issue":"participante documentado ausente do catálogo"}
- {"team":"Ilha das Lendas","league":"CBLOL","year":"2026","issue":"sem jogadores atuais no catálogo"}
- {"team":"PaiN Legends","league":"CBLOL","year":"2026","issue":"participante documentado ausente do catálogo"}
- {"team":"Sucata","league":"CBLOL","year":"2026","issue":"participante documentado ausente do catálogo"}

## Equipes com jogadores de liga Tier 1 sem participação registrada na região
- 9z Globant
- Docta Esports Club
- Golden Lions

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
