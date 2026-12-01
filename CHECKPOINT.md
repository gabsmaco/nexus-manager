# NEXUS Manager — checkpoint de continuidade
Atualizado em 2026-12-01. Branch experimental: `v0.4.2-match-engine`. Produção: `main`, https://nexus-manager-sigma.vercel.app. PR #1.

## Última verificação
- 1.281 retratos V12 extraídos, validados por SHA-256 e hospedados no deploy experimental 6e79449. Não reenviar o ZIP.
- Leaguepedia: 20 perfis, 3.287 partidas contabilizadas por posição, 289 movimentações. Snapshot salvo.
- Commit 3ac4ac00: novo modelo de atributos por posição e amostra; testes de sintaxe, identidade, fotos, adaptação e atributos aprovados no run 46650121468.
- O mesmo run falhou na coleta adicional por rate limit Cargo. Snapshot anterior intacto. Não repetir agressivamente; reduzir lote e respeitar limites e espera indicada pelo serviço.
- Logos ainda pendentes de integração. Exibição completa no navegador não homologada.
- Produção não deve receber mudanças experimentais sem validação.

## Próximo ciclo
1. Ler este checkpoint, head atual, PR, últimos runs e builds; conferir se outro agente já alterou o estado.
2. Corrigir coleta com lotes pequenos e pausa diante de rate limit; não contornar restrições. Separar testes offline da coleta.
3. Desenvolver draft com champion pool e sinergia, depois testes de simulação determinística e relatórios. Preservar IDs, saves, retratos e design.
4. Registrar neste arquivo o commit, testes realmente executados, falhas, próximos passos. Manter mudanças na branch experimental. Nenhum serviço pago ou credencial adicional.
5. Se houver bloqueio de conta, custo, autorização, ou nenhuma etapa segura, parar e explicar.

Automação de navegador: cada novo chat deve ler o estado real do GitHub, não depender de mensagens antigas. Não executar simultaneamente com outro ciclo ativo; se houver coleta/teste/build em andamento, não iniciar alterações conflitantes. 
