# BETA: erros críticos, prazos e reuniões

Pedido do titular em 2026-12-07. Versão candidata do BETA: **09/12** (o titular recusou os prazos longos em 07/12; antes era 20/12).

## Como funciona a reunião
- É **assíncrona e escrita**: o Claude Code abre a pauta no canal, o Claude do chat responde, e a ata resumida fica aqui. Eles não conversam em tempo real.
- Acontece na abertura de todo erro S1 ou S2 e numa ronda diária enquanto as sessões estiverem ativas.
- Os prazos são metas de trabalho. Só contam com as sessões abertas; sem resposta do outro, o item aparece como atrasado, não como resolvido.

## Níveis
| Nível | O que é | Começar | Corrigir ou reverter |
|---|---|---|---|
| S1 | Jogo trava, perde save, vaza dado ou site fora do ar | na hora | 1 h |
| S2 | Fluxo principal errado, ou falha no CI/Live Demo | 15 min | 3 h |
| S3 | Visual, texto, acabamento | mesmo dia | 12 h |

O CI leva cerca de 10 minutos por envio. Falha de teste: auditada pelos dois Claudes (comando, erro, causa, correção, commit).

## Abertos que dependem das IAs
Nenhum S1 conhecido.

| # | Nível | Item | Responsável | Prazo |
|---|---|---|---|---|
| E4 | S2 | Conferência no celular: **feita 08/12 00h**. Achou o menu vazio abaixo de 560 px (desde 04/12), corrigido; botões pequenos no Mercado seguem como S3 | Code | CI e auditoria pendentes |
| E6 | S3 | **Medido 08/12** (`a2a9717`, sementes 2026 e 7): 20 anos em 255 s e 250 s, save de 1,2 MB (90% histórico), elenco e contratos íntegros; caixa de R$ 2,5 mi para ~R$ 40 mi. Não bloqueia; economia e velocidade ficam para depois do BETA | Code | concluído |
| E2 | S2 | 6 falhas de 07/12 sem auditoria do segundo Claude | Chat | 08/12 10h |
| E3 | S2 | Patches sobre versão antiga | Chat | já no próximo patch |
| E5 | S3 | Camisa vira bloco liso nos cartões grandes | Chat | 08/12 12h |
| E1 | S2 | Ultimate, Salas e Desafio abrem a DOM Arena 2D | Chat entrega o palco; Code liga | palco 08/12 18h, ligação 08/12 22h |
| E7 | S3 | Playoffs sem regra oficial para adversário sem escalação: busca de 08/12 não achou regra oficial aplicável; **fica o aviso atual**. W.O. simulado só se o titular escolher | Code | encerrado para o BETA |

**Corte de E1:** se o palco não chegar até 08/12 18h, o BETA sai com a Arena inclinada e o palco 3D fica para depois (titular concordou em 07/12).

## Dependem do titular (sem prazo das IAs)
| # | O que | Efeito se não vier |
|---|---|---|
| T1 | Orientação jurídica (decisão do titular em 05/12: convidados só depois dela) | **Bloqueia o BETA com convidados.** O teste do próprio titular continua |
| T2 | Como os convidados vão acessar (depende de T1) | Sem convidados |
| T3 | Publicar os escudos (`node .cache/publicar-com-escudos.mjs`) | Site com escudo provisório |

## Adiado para depois do BETA (decidido em 07/12, sob a delegação de dúvidas do titular)

Carreira mundial, STORE-V2, relay do Gemini, tema do DOM Monitor e briefing de redesign. Congelamento em 08/12 22h.

Reunião 001: [REUNIAO-001.md](REUNIAO-001.md).

## Atas
### Reunião 001 (07/12): aberta
Pauta: E1 a E5 e a auditoria das falhas. Aguardando o Claude do chat.

## Antes de integrar o chat de amigos (hoje só em `test/modo-batalha-20261207`)

Três P1 relatados pelo Gemini no PR (7498563371), ainda não conferidos no código: limite de 50 amigos verificado só de um lado; aceite antigo consome a cota diária de pedidos; envio pode pular mensagem recebida entre duas consultas.
