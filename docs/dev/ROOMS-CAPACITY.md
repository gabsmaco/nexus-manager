# Capacidade medida do servidor de salas (PoC)

Gerado por `node tools/rooms-capacity.mjs --write` em 2026-12-04. Máquina: Intel(R) Core(TM) i5-10300H CPU @ 2.50GHz · 8 núcleos · Node v26.14.0 · win32. Servidor no mesmo processo, 127.0.0.1, SQLite em memória, autenticação de TESTE local.

Cada par percorre o fluxo inteiro **ao mesmo tempo que os outros pares**: login → sala privada → entrada por código → Pronto dos dois → os dois pedem a partida simultaneamente → replay. Critério: em toda sala a partida é executada **uma única vez** e os dois lados recebem o mesmo resultado e o mesmo replay.

| pares simultâneos | concluídos | tempo total | partidas/min | partida p50 / p95 (ms) | Pronto p95 (ms) | RSS (MB) |
|---|---|---|---|---|---|---|
| 10 | 10/10 | 3.7 s | 161 | 3482 / 3482 | 35 | 185 |
| 25 | 25/25 | 8.7 s | 173 | 8242 / 8251 | 76 | 213 |
| 50 | 50/50 | 17.6 s | 170 | 16835 / 16838 | 142 | 244 |

## Leitura
- Medição local de laboratório, não promessa de produção: o mesmo processo gera a carga e serve, e o limite por endereço foi elevado só aqui (ele é testado em `tests/rooms-server.test.mjs`).
- A partida roda o motor completo no servidor, de forma síncrona: as partidas são atendidas uma de cada vez (vazão estável perto de 3 por segundo nesta máquina) e a latência cresce com a fila. Próximo passo técnico: executar a partida num pool de worker threads, para usar os núcleos e não bloquear o servidor.
- Achado desta medição (2026-12-04): com o keep-alive padrão do Node (5 s), o laço ocupado por segundos fazia o servidor fechar conexões reaproveitadas pelo cliente (ECONNRESET a partir de 25 pares simultâneos). Corrigido com keepAliveTimeout de 65 s; o teste de capacidade passou a exigir zero falhas.
- Escala real depende do provedor e da topologia, que seguem como decisão do titular.
