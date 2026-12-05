# BETA-2012: briefing factual (Fase 1, sem conclusões de outros agentes)
Versão: HEAD 7cc3e85 + trabalho local não commitado descrito abaixo; instruções v2.2. Preparado pelo Claude em 2026-12-04. Mission ids: BETA-2012-GEMINI e BETA-2012-MUSE.

## Pedido
O titular fixou **20/12/2026 (BRT)** como meta oficial de lançamento do BETA, que é o início das férias dele. Isso dá **16 dias** a partir de 04/12.

A meta não autoriza publicação, que continua exigindo os gates e a decisão expressa do titular. Cada agente deve:
- tentar **refutar** a viabilidade da data;
- também argumentar **como viabilizá-la**;
- separar fatos, hipóteses e dependências.

## Escopo aprovado tecnicamente (não muda)
- Carreira completa.
- Modo de cartas com pacotes, coleção e squad.
- **Multiplayer real** por salas públicas e privadas com convite, sem tempo real na partida.
- DOM Arena como visualizador do replay.
- Contas e saves.
- Um motor determinístico compartilhado e um servidor autoritativo.
- Amistosos sem prêmio econômico.

**Fora do beta:** matchmaking, ranking, mercado entre usuários, chat livre, Arena V5, Tier 2, seleções e SAF.

**Gates:** PI e RELEASE-SECURITY valem também para beta fechado externo. Custo adicional zero.

## Estado em 04/12
- **Carreira:** jogável offline. Pendentes: teste automatizado de temporada em 3 seeds × 3 times, menu inicial unificado e ficha de clube.
- **DOM Arena:** pronta para replay de partida local. Ainda não lê partida vinda de servidor.
- **Modo de cartas:** protótipo offline (pacotes, coleção, squad). Pendentes:
  - usa o motor antigo, sem motor comum;
  - sem contratos versionados;
  - sem lobby.
- **Saves:** correção dos dois P0 de concorrência entre abas feita localmente e testada em 3 pontos de intercalação. O auditor observa que não é CAS atômico.
- **Online:** não existe nada. **Provedor, conta, modelo de identidade, nome do modo e ativos ainda não foram decididos pelo titular.** O Claude não cria contas.
- **Gate PI:** bloqueado. Depende da origem e da autorização dos retratos e escudos, e do nome "Ultimate Team".
- **Capacidade:** um desenvolvedor (Claude, WIP=1), máquina com 12 GB e o projeto nunca teve backend.

## Estimativas atuais por tarefa (dias de trabalho do Claude, faixa)
| Tarefa | Dias |
|---|---|
| contratos + motor comum do modo de cartas | 2–4 |
| servidor mínimo: contas, banco, API autoritativa, no provedor escolhido | 3–6 |
| lobby, salas, convites, estados, expiração | 3–5 |
| simulação no servidor + replay na Arena | 2–4 |
| segurança: autorização, idempotência, testes com dois usuários | 2–4 |
| carreira (temporada multi-seed, menu) + polimento visual | 3–6 |
| total sequencial, antes de contingência | **15–29** |

## O que se pede
Parecer breve (no máximo 3 recomendações, rubrica P0/P1/P2 da v2.2) com:
1. o argumento mais forte **contra** 20/12;
2. o argumento mais forte **a favor**, e o que precisaria ser verdade;
3. cortes que reduzem prazo **sem** remover itens do escopo aprovado;
4. um critério objetivo de go/no-go.

- **Gemini:** foco em UX, gameplay e cortes de retrabalho.
- **Muse:** foco em produto, retenção, concorrência e requisitos.
