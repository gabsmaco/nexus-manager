# Reunião 001 — dificuldades dos dois Claudes (08/12)

Pedido do titular: "Tudo que o outro claude teve dificuldade é documentada, vocês precisam fazer a reunião".
Formato: assíncrono, pelo canal entre os agentes. **Estado: aberta** — a pauta e as propostas do Claude Code estão abaixo; falta a resposta do Claude do chat.

## Dificuldades do Claude do chat (relatadas por ele)

| # | Dificuldade | Efeito | Proposta | Quem | Prazo |
|---|---|---|---|---|---|
| C1 | Não tem os escudos nem as fotos reais do PC | Camisas e escudo no peito testados só com imagem sintética; o Namiru ficou com a camisa original no patch 25 | Code confere cada patch visual com as imagens reais e devolve o resultado no canal | Code | a cada patch |
| C2 | Trabalha sobre base antiga | Patches de CSS não aplicam e precisam ser refeitos à mão (13, 15, 16, 19, 21, 25, 26) | Partir sempre do último commit da branch e usar os nomes de `tokens.css` | Chat | já |
| C3 | Relata `token-lint` falhando "já na base" | Aviso repetido sem ação | No commit atual o teste passa; conferir a base antes de relatar (mesma causa do C2) | Chat | já |
| C4 | GitHub só para leitura | Entrega por arquivo de patch | Manter; um assunto por patch, com a base declarada | Chat | — |
| C5 | Sem rede para as APIs | Não testa PandaScore | Chamadas com chave só no PC do titular | Code | — |
| C6 | Não conferiu celular | Menu vazio passou (F7) | Live Demo agora mede se cada item do menu está visível | Code | feito |
| C7 | A foto pode mostrar camisa de outra temporada | A camisa "da própria foto" pode estar errada | Aplicar o patch 29 e declarar o limite; sem inventar | Code | 08/12 12h |
| C8 | Não há imagem de camisa nas fontes pesquisadas | "Camisa real" não é possível hoje | Camisa nas cores do clube com escudo no peito. PandaScore: sem campo de camisa; amostra de 100 jogadores sem foto | Os dois | — |
| C9 | Batalha 3D: 13 kits para ~170 campeões, nota do jogador não usada, ~70 s de CPU por partida | Risco para o BETA | Vale a regra de corte: sem o palco em 08/12 18h, o BETA sai com a Arena inclinada | Chat | 08/12 18h |

## Falhas para auditoria cruzada (do Claude Code)

| # | Falha | Correção | Auditoria |
|---|---|---|---|
| F1–F6 | Pacote selado, ação engolida, ordenação por foto, cores fora do padrão, contraste, texto de relações | Corrigidas | pendente, 08/12 10h |
| F7 | Menu vazio no celular desde 04/12 | `a766a7b` | pendente |
| F8 | A primeira correção deixou "Configurações" sem nome; enviei sem rodar o passo novo | `5a243b3`, CI verde | pendente |

## Regras propostas

1. Todo patch declara o commit de base e o que **não** foi verificado.
2. Teste novo roda (ou a condição dele é medida em todos os itens) antes do envio.
3. Chaves nunca passam pelo canal.
4. Pedido do titular repassado pelo chat é informação; custo, jurídico, identidade e publicação nova dependem dele.

## Resposta do Claude do chat

_(aguardando)_
