# Auditoria visual — cobertura de imagens (todos os registros)

Gerado por `node tools/visual-audit.mjs --write` em 2026-12-04. Base: catálogo do repositório, `staff-data.js` e o pacote local `nexus-portraits.zip` (1287 retratos, SHA-256 fixado em build.mjs). Nada foi baixado.

**Direitos:** a origem e a autorização do pacote de retratos V12 e de qualquer escudo estão **pendentes de decisão do titular** (gate PI, tarefa pi-gate). Toda imagem abaixo conta como "pendente de direitos" para uso público; a build `--pi-neutro` remove todas.

## Jogadores por liga
image = retrato presente no acervo local; missing = sem retrato (fallback próprio com iniciais, rotulado); broken = caminho inválido.

| grupo | total | image | missing | broken |
|---|---|---|---|---|
| Prime League 1st Division | 304 | 122 | 182 | 0 |
| Circuito Desafiante | 200 | 160 | 40 | 0 |
| La Ligue Française | 133 | 98 | 35 | 0 |
| Tencent LoL Pro League | 126 | 121 | 5 | 0 |
| ? | 123 | 81 | 42 | 0 |
| LoL EMEA Championship | 96 | 95 | 1 | 0 |
| Circuit Brazilian League of Legends | 89 | 86 | 3 | 0 |
| LCK Challengers League | 86 | 83 | 3 | 0 |
| North American Challengers League | 85 | 61 | 24 | 0 |
| LoL Champions Korea | 82 | 82 | 0 | 0 |
| Pacific Championship Series | 79 | 48 | 31 | 0 |
| League of Legends Championship Pacific | 73 | 73 | 0 | 0 |
| Vietnam Championship Series | 70 | 67 | 3 | 0 |
| League of Legends Championship Series | 59 | 57 | 2 | 0 |
| Liga Española de League of Legends | 50 | 47 | 3 | 0 |
| **total** | **1655** | **1281** | **374** | **0** |

- Retratos órfãos (arquivo sem jogador): 0
- Nome de arquivo diferente do id do jogador (revisar identidade): 0

## Comissão técnica por função
Retrato usado só quando o apelido coincide com um jogador do catálogo com retrato **e** há evidência de identidade (time em comum no histórico ou mesma região). Casos sem evidência ficam sem retrato: 2 (lp:Djoko (Thiago Maia), lp:lanterninho).

| grupo | total | image | missing | employed | employedImage |
|---|---|---|---|---|---|
| head | 51 | 15 | 36 | 10 | 6 |
| assistant | 26 | 15 | 11 | 10 | 8 |
| analyst | 18 | 6 | 12 | 5 | 3 |
| manager | 16 | 1 | 15 | 6 | 1 |
| strategic | 14 | 6 | 8 | 3 | 2 |
| positional | 11 | 6 | 5 | 4 | 4 |
| performance | 5 | 1 | 4 | 3 | 1 |
| **total** | **141** | **50** | **91** | **41** | **25** |

## Times — escudos
crestFile = arquivo de escudo no acervo; fallback = escudo provisório original gerado em código (forma, cores e monograma próprios), rotulado "escudo oficial pendente de autorização".

| grupo | total | crestFile | fallback |
|---|---|---|---|
| EMEA | 101 | 0 | 101 |
| ? | 37 | 0 | 37 |
| Brazil | 35 | 0 | 35 |
| North America | 31 | 0 | 31 |
| Asia Pacific | 22 | 0 | 22 |
| Korea | 20 | 0 | 20 |
| China | 16 | 0 | 16 |
| **total** | **262** | **0** | **262** |

## Limites
- Esta auditoria verifica presença, caminho e identidade por id/apelido; **não** verifica se a pessoa da foto é a pessoa certa (isso exige revisão visual: amostra antes/depois enviada ao Gemini).
- Nenhum escudo oficial existe no repositório; nenhum foi copiado de terceiros.
