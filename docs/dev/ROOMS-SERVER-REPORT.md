# Servidor de salas: relatório (plano 100 / 1.3, só leitura)

Fonte: `server/rooms-server.mjs`, `server/alert-log.mjs`, `tools/rooms-backup.mjs`, `tools/rooms-capacity.mjs` (09/12/2026). Nada foi alterado no comportamento.

## Banco (SQLite, `node:sqlite`)
- PRAGMAs ao abrir: `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=3000`. Migrações por versão, idempotentes (`schema`).
- Tabelas: `accounts`, `sessions`, `cards` (PK conta+uid), `rooms` (`code` UNIQUE, JSON do estado), `invites`, `feedback`, `defenses`, `challenges`, `meta`.
- Índices explícitos: `rooms_open(visibility,state)` e `challenges_by(challenger,played_at)`. As chaves primárias cobrem o resto.
- Consultas sem índice próprio (tabelas pequenas no piloto, sem custo medido): `sessions` por `account` e por `expires`, `feedback` por `(account,at)`, `rooms` por `host`. Só valem índice se o volume crescer.

## Limites
| Limite | Valor |
|---|---|
| Corpo de requisição | 16 KB (resposta 413) |
| Sessão | 12 h |
| Requisições por conta | 120 por minuto (429) |
| Login por convite e tentativas de código | 10 por minuto por endereço/conta |
| Sugestões | 20 por dia por conta |
| Desafios assíncronos | 30 por hora por jogador |
| Salas abertas por anfitrião | 3 |

- Os limitadores ficam **em memória** (`limiter`): reiniciar o servidor zera as janelas. O mapa se poda quando passa de 10 000 chaves. No piloto, no PC do dono, isso é aceitável; só importaria se o processo reiniciasse em laço.

## Retenção
- `sessions`: as expiradas são apagadas a cada login.
- `rooms`: salas abertas/cheias/prontas são "varridas" (liquidadas) por `sweep`; **salas encerradas não são apagadas** (cada uma guarda um JSON). O banco só cresce.
- `feedback`, `challenges`, `defenses`: sem expurgo.
- `alert.log`: JSONL, rotação por tamanho (1 MiB) e por dia UTC, guarda 5 arquivos, em `.cache/logs`, sem segredos (limpeza de tokens, e-mails, convites).
- Backup: `tools/rooms-backup.mjs` (cópia verificada, retenção de 7, restauração testada em isolamento). Fica em `.cache/rooms-backups`, fora do Git e do Drive.

## Capacidade medida (`node tools/rooms-capacity.mjs`, esta máquina)
- Em linha: cerca de 270 a 290 partidas por minuto, sem erros (10, 25 e 50 pares).
- Pool de 4 workers: cerca de 520 a 550 por minuto, sem erros; memória de 445 a 727 MB (RSS).
- Para amigos em teste fechado, a folga é ampla.

## Recomendações (não aplicadas, sem urgência)
1. Se o piloto crescer: expurgar salas encerradas há mais de N dias **depois** de um backup verificado.
2. Índice em `sessions(account)` só se aparecer lentidão medida.
3. Limites em memória: manter; documentar que reiniciar zera as janelas.
