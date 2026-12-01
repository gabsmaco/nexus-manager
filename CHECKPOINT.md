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

## Ciclo manual — 2026-12-01 10:13 America/Bahia
- Mantido snapshot de 20 perfis. Coleta suspensa em pushes por rate limit; despacho manual de lote máximo 5, intervalo 12 s, sem retry imediato. Não executar até respeitar a pausa do provedor.
- Separada regressão offline da coleta. Novo planejador de draft com busca em feixe limitada, conforto com amostra de vitórias, estratégia, composição e fallback legal anterior. Testes adicionados, execução ainda não confirmada no momento do commit.
- Próximo: consultar CI offline e preview, corrigir falhas; testar partida inteira e preservar saves. Só retomar coleta após cooldown adequado.

## Ciclo manual — 2026-12-01 10:34 America/Bahia
- CI offline do f45c6f9 aprovado (run 46654257858); preview Vercel READY. Coleta Leaguepedia continua pausada; 20 perfis preservados.
- Corrigido adversário em rodada de folga e ordem de avanço do calendário para não avançar por draft inválido. Adicionado teste integrado em VM Node: partidas completas, determinismo com seed, totais de K/D, tabela, serialização e nova temporada. Ainda não executado nesta revisão; consultar CI antes de considerar aprovado.
- Próximo: validar nova regressão, corrigir falhas, avançar playoffs/mercado IA e testes no navegador. Produção preservada.

## Ciclo manual — 2026-12-01 10:57 America/Bahia
- CI 46658025328: identidade, atributos e draft aprovados; teste integrado falhou (3 titulares da paiN, esperava 5). Base real confirma Boal, Namiru, Ceos e técnico Sarkis; não inventar escalações nem substituir a base histórica.
- Ajustado teste para preencher vagas com E.autoLine, verificar agentes livres, propriedade, contrato e saldo, antes de exigir cinco titulares. Nenhuma mudança na base ou produção. Regressão nova ainda pendente.
- Próximo: verificar CI, investigar demais falhas antes de playoffs. Coleta Cargo segue pausada. Logos e navegador não homologados.

## Ciclo manual — 2026-12-01 11:15 America/Bahia
- CI 46662134074 aprovado no b5e4478. Regressão integrada de partidas, saves e tabela confirmada.
- Implementados playoffs regionais simulados: top 4 com semifinais BO3 e final BO5 (top 2 se menos de 4 equipes), classificação regular separada, resultados IA, campeão, arquivo de temporadas e preservação de saves antigos encerrados. Interface e testes ampliados; nova regressão ainda não confirmada.
- Próximo: verificar CI e corrigir falhas; testar Fearless em BO5, mercado IA, patrocínios e navegador. Coleta Cargo pausada. Produção intacta.

## Ciclo manual — 2026-12-01 11:17 America/Bahia
- CI 46665579021 aprovado no f2179a1: playoffs e regressão offline confirmados. Fearless BO5 integral ainda não isolado em teste específico.
- Implementado mercado de IA entre equipes da temporada na virada do calendário, com orçamentos simulados separados, agentes livres e reservas excedentes, até duas compras por clube, proteção do elenco do usuário, persistência e histórico visível. Testes adicionados; nova execução CI ainda não confirmada. A economia dos adversários ainda é simplificada e não contabiliza salários ou receitas de negociações do usuário.
- Próximo: confirmar CI, corrigir se necessário, validar Fearless BO5 e avançar patrocínios, logos e navegador. Cargo pausado, produção preservada.
