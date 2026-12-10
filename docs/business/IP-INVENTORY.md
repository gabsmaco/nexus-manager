# Inventário de PI e proveniência (gerado em 2026-12-05)

Gerado por `node tools/ip-inventory.mjs --write` a partir do manifesto do build (`build.mjs`) e dos arquivos de dados. Não é parecer jurídico. "Não documentada" quer dizer que o repositório não registra a origem nem a licença: **não** quer dizer que seja indevida, mas exige verificação antes de qualquer distribuição.

| Ativo | Quantidade | Origem registrada | Situação |
|---|---|---|---|
| Código do motor e da interface | 87 arquivos publicados | original deste repositório (histórico Git) | autoria do projeto |
| Design tokens (`tokens.css`) e ícones SVG (`ui-icons.js`, glifos do menu em `ui-shell.js`) | 1 folha de tokens; 21 ícones + glifos do menu | original deste repositório (desenho geométrico próprio), **exceto 5 ícones de posição `role-*` do game-icons.net (CC BY 3.0)** | autoria do projeto; crédito em `THIRD-PARTY-NOTICES.md` |
| Nomes de campeões | 173 | Riot Games (League of Legends) | PI da Riot em jogo: **conflita com a política oficial** |
| Imagens de campeões | carregadas em tempo real | Riot Data Dragon (`champion-art.js`) | PI da Riot em jogo: **conflita** |
| Modelos 3D e animações de campeões (DOM ANIMATION ENGINE) | cache local fora do Git (.cache/models), só na demo privada | LeagueModelsGLB (código GPL-3.0; modelos © Riot Games); Khada sem API e com engenharia reversa proibida | PI da Riot em jogo: **conflita**; uso privado; nunca no repositório, no dist/ nem na Vercel; build pública usa figuras originais |
| Jogadores (nomes, times, histórico) | 1655 | Leaguepedia, CC BY-SA 3.0 (`DATA-CREDITS.md`) | texto da wiki licenciado; nomes de pessoas reais e marcas exigem avaliação |
| Retratos de jogadores | caminho previsto em 1655 jogadores; 1.281 arquivos no pacote (SHA-256 fixado) | **não documentada por arquivo** | **verificar com o titular a origem do pacote "V12"** e a autorização de imagem |
| Times e organizações | 262 | Leaguepedia, CC BY-SA 3.0 | marcas de terceiros: uso nominativo a avaliar |
| Escudos e logos de times | 212 com caminho local | **não documentada por arquivo** | marcas de terceiros: verificar origem e autorização |
| Elencos, comissão, eventos e organizações | gerados pelos coletores | Leaguepedia, CC BY-SA 3.0, com atribuição | licenciado; manter atribuição |
| Notas, potencial, finanças e peneiras | — | simulação própria, rotulada | original |

## Hosts externos referenciados pelo código publicado

- `ddragon.leagueoflegends.com`: 1 arquivo(s) (champion-art.js)
- `lol.fandom.com`: 5 arquivo(s) (app.js, league-base.js, leaguepedia-data.js, roster-data.js, …)

## Fora do build (não distribuído)
- `referencias/` (cópia do TransferLoL) e `docs/design/referencias` (acervo local): consulta apenas, ignorados pelo Git.
- Playwright: só testes.

## Próximos passos (decisão do titular)
1. Confirmar a origem e a autorização do pacote de retratos e dos escudos.
2. Decidir, com orientação jurídica, sobre o acesso público à produção, que usa PI da Riot (ver `RIOT-PLAYBOOK.md`).
3. A build `--pi-neutro` é alternativa separada para demonstração externa; o jogo principal mantém escudos, retratos e identidade dos clubes (determinação do titular, 2026-12-04, CHATGPT-REVIEW 7401299142).
4. O plano de contato institucional com a Riot para licenciamento e parcerias (`RIOT-PLAYBOOK.md`) é mantido; só o titular o executa. Até haver autorização documentada, nenhum ativo com direitos pendentes é publicado ou usado publicamente, e o projeto não alega licença nem afiliação.
5. Escudos: o código exibe `logos/<time>.webp` automaticamente quando o arquivo existe; hoje nenhum arquivo de escudo está no repositório (fila: `escudos-acervo`).
