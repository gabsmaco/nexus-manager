# Capacidade medida do servidor de salas (PoC)

Gerado por `node tools/rooms-capacity.mjs --write` em 2026-12-04. Máquina: Intel(R) Core(TM) i5-10300H CPU @ 2.50GHz · 8 núcleos · Node v26.14.0 · win32. Servidor no mesmo processo, 127.0.0.1, SQLite em memória, autenticação de TESTE local.

Cada par percorre o fluxo inteiro **ao mesmo tempo que os outros pares**: login → sala privada → entrada por código → Pronto dos dois → os dois pedem a partida simultaneamente → replay. Critério: em toda sala a partida é executada **uma única vez** e os dois lados recebem o mesmo resultado e o mesmo replay.

| execução | pares simultâneos | concluídos | tempo total | partidas/min | partida p50 / p95 (ms) | Pronto p95 (ms) | RSS (MB) |
|---|---|---|---|---|---|---|---|
| em linha | 10 | 10/10 | 3.8 s | 159 | 3513 / 3514 | 40 | 179 |
| pool (4 workers) | 10 | 10/10 | 2.3 s | 266 | 1582 / 2047 | 63 | 430 |
| em linha | 25 | 25/25 | 8.8 s | 170 | 8335 / 8341 | 94 | 207 |
| pool (4 workers) | 25 | 25/25 | 4.0 s | 380 | 2196 / 3356 | 86 | 622 |
| em linha | 50 | 50/50 | 17.4 s | 173 | 16579 / 16664 | 136 | 204 |
| pool (4 workers) | 50 | 50/50 | 7.3 s | 409 | 3877 / 6538 | 145 | 656 |

## Leitura
- Medição local de laboratório, não promessa de produção: o mesmo processo gera a carga e serve, e o limite por endereço foi elevado só aqui (ele é testado em `tests/rooms-server.test.mjs`).
- **Em linha** (`ROOMS_WORKERS=0`): a partida roda o motor no laço do servidor, uma de cada vez, e a latência cresce com a fila.
- **Pool de workers** (`server/match-pool.mjs`): cada worker carrega o motor uma vez; o seed HMAC é calculado na thread principal e os dois jogadores compartilham uma computação por sala. A tabela compara as duas execuções na mesma máquina e na mesma carga.
- Achado desta medição (2026-12-04): com o keep-alive padrão do Node (5 s), o laço ocupado por segundos fazia o servidor fechar conexões reaproveitadas pelo cliente (ECONNRESET a partir de 25 pares simultâneos). Corrigido com keepAliveTimeout de 65 s; o teste de capacidade passou a exigir zero falhas.
- Escala real depende do provedor e da topologia, que seguem como decisão do titular.
