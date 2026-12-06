# BETA fechado (domingo 06/12/2026): estado, limitações e checklist do piloto

Escopo aprovado: [BRIEFING-BETA-2012.md](BRIEFING-BETA-2012.md). Cada critério aponta evidência que roda; nada aqui é aprovado sem o teste citado. Atualizado em 2026-12-05 (homologação dc333ea: regressão 90/90, CI verde, Live Demo 51/51).

## Critérios técnicos × evidência
| Critério do escopo | Estado | Evidência |
|---|---|---|
| Carreira completa | jogável offline | `tests/season.test.mjs`, `tests/v1-season.test.mjs`, `tests/sim-long.test.mjs`, `tests/career-stress.test.mjs` |
| Cartas: pacotes, coleção, squad, química, copa, batalha na DOM Arena | jogável offline | `tests/ut-cup.test.mjs`, `tests/ut-visual.test.mjs` |
| Multiplayer por salas públicas/privadas com convite | **laboratório** (servidor autoritativo local; o acesso pelo Tailscale foi retirado por decisão do titular, 7440028996) | `tests/rooms-server.test.mjs`, `tests/rooms-online.test.mjs`, `tests/rooms-ui.test.mjs`, `tests/ut-contracts.test.mjs` |
| DOM Arena como visualizador do replay | pronta (local e replay do servidor do laboratório) | `tests/arena-model.test.mjs`, `tests/anim-timeline.test.mjs` |
| Contas e saves | saves locais prontos; contas só no laboratório (login de teste) | `tests/store.test.mjs`, `tests/save-size.test.mjs` |
| Motor determinístico compartilhado + servidor autoritativo | motor pronto; servidor no laboratório local e no laboratório Linux do CI | `tests/determinism.test.mjs`, `tests/rooms-capacity.test.mjs`, `tests/rooms-pool.test.mjs` |
| Amistosos sem prêmio econômico | pronto | `tests/beta-status.test.mjs` (código das salas não toca moedas, dinheiro nem cartas) |

## Limitações conhecidas (honestas, para os convidados)
- **Online só em laboratório.** O acesso pelo Tailscale foi retirado (decisão final do titular, 7440028996). O piloto online por navegador, sem VPN e com autenticação própria (7439273530, 7439290852), ainda não está homologado; até lá, o BETA é offline mais salas no laboratório.
- **Equilíbrio da carreira.** Uma diferença de 2 a 3 pontos de força vira domínio quase total (ex.: 16-1 numa temporada do CBLOL). Medido com `tools/career-stress.mjs`; calibração depois do BETA.
- **Visão 3D da Arena** só na demo privada local (modelos sem autorização de uso público). A versão pública usa a arena 2D.
- **Imagens.** Escudos e retratos sem autorização confirmada ficam fora de qualquer publicação (gate PI). Sem arquivo, aparece fallback rotulado.
- **Acompanhamento.** O titular e o Muse acompanham pelo Notion ("DOM Monitor — Espelho ao vivo"), atualizado por programa local sem IA (`tools/notion-sync.mjs`); o jogo não tem layout de celular dedicado.
- Fora do BETA por escopo: matchmaking, ranking, mercado entre usuários, chat livre, Tier 2, seleções e SAF.

## Checklist do piloto fechado (5 a 10 convidados)
Nada é publicado nem convite é enviado sem todos os itens marcados.
- [x] Regressão, CI e Live Demo verdes na versão candidata (c64ae10: regressão 94/94, CI verde, Live Demo 52/52; ficha do clube depois, CI verde em 758a942).
- [x] Saves isolados por navegador, com migração idempotente e backup/restauração local (`tests/store.test.mjs`).
- [x] Resultado oficial só no servidor; resultado forjado recusado (`tests/rooms-server.test.mjs`).
- [x] Logs sem segredos (`tests/secret-scan.test.mjs`).
- [ ] Servidor do piloto acessível aos convidados pelo navegador, sem VPN, com autenticação própria (7439273530): a homologar.
- [ ] **Titular:** gate PI (imagens e nome do modo) — `docs/business/IP-INVENTORY.md`.
- [x] Build neutra (`node build.mjs --pi-neutro`) gerada e verificada em 2026-12-05: 14 telas, nenhum pedido a servidor externo, 0 erros de página (`tests/browser/pi-neutral-requests.mjs`, manual). Reduz o risco de imagens; nomes de campeões, jogadores e clubes continuam.
- [x] Acesso restrito por convite: código por convidado criado pelo titular neste PC, só o hash guardado, revogação encerra sessões (`tests/rooms-invite.test.mjs`, passo na Live Demo). Exposição ao navegador dos convidados segue o item acima.
- [x] Canal privado de sugestões dos convidados: formulário nas Salas, só para quem entrou com convite; fica neste PC com apelido, horário, tipo e texto (sem endereço nem dados do aparelho, LGPD); até 20 por dia; o titular lê com `node server/rooms-server.mjs --feedback` (`tests/rooms-invite.test.mjs`, passo na Live Demo).
- [ ] Homologação do titular e RELEASE-SECURITY assinados.
