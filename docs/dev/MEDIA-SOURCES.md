# Fontes de escudos e fotos da comissão: pesquisa (2026-12-04, CHATGPT-REVIEW 7412540176)

Pesquisa feita pelo Claude, porque o Gemini não tem web nesta configuração. Nada aqui contorna bloqueios. O acesso a dados não autoriza o uso de imagens.

## Resultado por fonte
| fonte | o que oferece | imagens? | custo | situação para o DOM |
|---|---|---|---|---|
| CDN da Leaguepedia (fandom) | escudos e fotos | sim | grátis | **recusa (HTTP 403)**; respeitado, sem contorno |
| [GRID Open Access](https://grid.gg/riot-open-access/) | dados de partidas LoL/VALORANT, com atraso | a página não menciona logos nem fotos | grátis para hobbyistas e projetos com receita < US$ 100 mil; comercial sob consulta | dados, não imagens; exige cadastro (só o titular cria conta) |
| [PandaScore](https://developers.pandascore.co/docs/introduction) | Fixtures (grátis), Historical e Pro Live (pagos) | a documentação de introdução não menciona imagens | grátis só no Fixtures | dados; sem licença de imagem declarada |
| [Liquipedia API](https://liquipedia.net/api-terms-of-use) | texto CC BY-SA 3.0 (LPDB mediante pedido aprovado) | logos sob **uso justo**, segundo o FAQ deles; fotos exigem permissão própria | grátis com limite | não serve como licença de imagem |
| Wikidata (P154 logo, P18 foto) + Wikimedia Commons | arquivos com licença declarada | sim, quando livres | grátis | **lícito com atribuição**, mas cobertura baixa (abaixo) |

## Medição no Wikidata/Commons (\`tools/wikidata-media.mjs\`, só descoberta)
- **Escudos:** amostra de 15 times.
  - 0 com logo livre.
  - Organizações grandes (Team Liquid, Vitality, GIANTX, Top Esports, Team WE, LGD) não têm logo no Wikidata. Os logos delas têm direito autoral, e o Commons só guarda logos simples em domínio público (ex.: paiN Gaming, PD-textlogo, e marca registrada).
- **Comissão:** amostra de 28 pessoas.
  - 1 foto livre: Godv, CC BY-SA 3.0.
  - 16 nomes pertencem a outras pessoas (homônimos), sem descrição de esports.
  - 11 não têm item no Wikidata.
- **Limite do servidor:** o Wikidata respondeu HTTP 429 depois de ~45 pedidos a 1 por segundo e de ~80 a 1 a cada 3 s. A ferramenta para ao primeiro 429 e retoma de onde parou.

## Conclusão
- **Fontes automáticas:** nenhuma fonte automática lícita cobre os escudos (0/262) nem a comissão (15/29 empregados) em escala.
- **Caminho viável:**
  1. **Kits de imprensa oficiais dos clubes ou autorização da Riot/organizações.** O contato institucional (\`docs/business/RIOT-PLAYBOOK.md\`) só o titular executa. Esse é o item que de fato depende do titular.
  2. **Commons/Wikidata em lotes lentos e retomáveis**, para o pouco que existe livre, com autor, licença e marca registrada registrados no inventário.
  3. Enquanto isso, o **escudo provisório original e rotulado** continua como fallback digno, e o núcleo do BETA não depende disso.
