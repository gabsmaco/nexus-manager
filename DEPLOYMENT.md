# Publicação

## Ambientes
| Ambiente | Origem | URL |
|---|---|---|
| Desenvolvimento | máquina local, `node build.mjs` + servidor estático em `dist/` | localhost |
| Homologação | push na branch `v0.4.2-match-engine` → preview automático da Vercel | URL de preview no PR #1 |
| Produção | branch `main` | https://nexus-manager-sigma.vercel.app |

A Vercel roda `node build.mjs` e publica `dist/` (`vercel.json`). Não há variáveis de ambiente nem segredos.

## Checklist antes de levar algo para `main`
1. CI "NEXUS offline regression" verde no último commit da branch.
2. Preview da Vercel com status READY.
3. Teste de navegador no preview: todas as telas, desktop e celular, sem erro de console novo.
4. Save antigo de produção carregado no preview sem perda (exporte em Configurações → importe no preview).
5. `CHANGELOG.md` e `CHECKPOINT.md` atualizados.
6. **Rollback preparado:** anote o deployment atual de produção na Vercel (ou o commit de `main`) antes do merge.
7. Merge do PR com aprovação do responsável pelo projeto. Agentes não fazem merge em `main` sem pedido explícito.

## Rollback
- **Mais rápido:** na Vercel, *Deployments* → deployment anterior de produção → *Promote to Production* (Instant Rollback). Não muda o git.
- **No git:** `git revert <merge>` em `main` e push. Não use `push --force` em `main`.
- Depois: registre o incidente em `CHECKPOINT.md` e abra issue com a causa.

## Correção emergencial (hotfix)
1. Branch `hotfix/<assunto>` a partir de `main`.
2. Correção mínima + teste que reproduz o problema.
3. CI verde + preview verificado → merge em `main` → merge de volta na branch experimental.
