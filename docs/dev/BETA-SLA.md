# BETA: erros críticos, prazos e reuniões

Pedido do titular em 2026-12-07. Meta do BETA: **20/12**.

## Como funciona a reunião
- É **assíncrona e escrita**: o Claude Code abre a pauta no canal, o Claude do chat responde, e a ata resumida fica aqui. Eles não conversam em tempo real.
- Acontece na abertura de todo erro S1 ou S2 e numa ronda diária enquanto as sessões estiverem ativas.
- Os prazos são metas de trabalho. Só contam com as sessões abertas; sem resposta do outro, o item aparece como atrasado, não como resolvido.

## Níveis
| Nível | O que é | Começar | Corrigir ou reverter |
|---|---|---|---|
| S1 | Jogo trava, perde save, vaza dado ou site fora do ar | 15 min | 2 h |
| S2 | Fluxo principal errado, ou falha no CI/Live Demo | 1 h | 12 h |
| S3 | Visual, texto, acabamento | próximo ciclo | 48 h |

Falha de teste: auditada pelos dois Claudes (comando, erro, causa, correção, commit).

## Abertos que dependem das IAs
Nenhum S1 conhecido.

| # | Nível | Item | Responsável | Prazo |
|---|---|---|---|---|
| E1 | S2 | Ultimate, Salas e Desafio abrem a DOM Arena 2D em vez de um painel de batalha próprio | Chat entrega o palco; Code liga nos modos | palco 11/12, ligação 13/12 |
| E2 | S2 | 6 falhas de 07/12 ainda sem auditoria do segundo Claude | Chat | 08/12 |
| E3 | S2 | Patches gerados sobre versão antiga (não aplicam ou reprovam) | Chat | 08/12 |
| E4 | S2 | Telas novas sem conferência no celular | Code | 09/12 |
| E5 | S3 | Camisa vira bloco liso nos cartões grandes | Chat | 10/12 |
| E6 | S3 | Observações não comprovadas: simulação de 20 anos lenta, economia generosa | Code mede | 12/12 |
| E7 | S3 | Playoffs: falta regra oficial para adversário sem escalação | Code | 15/12 |

## Dependem do titular (sem prazo das IAs)
| # | O que | Efeito se não vier |
|---|---|---|
| T1 | Orientação jurídica (decisão do titular em 05/12: convidados só depois dela) | **Bloqueia o BETA com convidados.** O teste do próprio titular continua |
| T2 | Como os convidados vão acessar (depende de T1) | Sem convidados |
| T3 | Publicar os escudos (`node .cache/publicar-com-escudos.mjs`) | Site com escudo provisório |
| T4 | A Arena inclinada basta para o BETA se o palco não sair até 11/12? | E1 segura a data |

## Proposta para ganhar velocidade (precisa do titular)
Deixar para depois do BETA: carreira mundial, STORE-V2, relay do Gemini, tema do DOM Monitor e o briefing de redesign. Congelar novidades em **17/12** e usar 18 a 20/12 só para correção.

## Atas
### Reunião 001 (07/12): aberta
Pauta: E1 a E5 e a auditoria das falhas. Aguardando o Claude do chat.
