# Recuperação de desastres

## O que pode ser perdido e onde está a cópia
| Ativo | Fonte de verdade | Cópia |
|---|---|---|
| Código e dados versionados | GitHub `gabsmaco/nexus-manager` | Clones locais; tags antes de cada publicação |
| Retratos | `nexus-portraits.zip` no repositório (SHA-256 `92d2051b…22eb` em `build.mjs`) | Clone local; não reenviar |
| Snapshot Leaguepedia | `leaguepedia-data.js` no git | Histórico do git (cada coleta é um commit) |
| Deploys | Vercel | Histórico de deployments (Instant Rollback) |
| Saves dos jogadores | `localStorage` + espelho IndexedDB de cada navegador (NexusStore) | Cópias automáticas verificadas (abertura, antes de importar/reiniciar/restaurar), exportação JSON em Configurações |

## Cenários
**Deploy quebrado em produção:** Instant Rollback na Vercel (ver `DEPLOYMENT.md`), depois corrigir na branch.

**Save corrompido de um jogador:**
1. O jogador restaura uma cópia em Configurações → Cópias de segurança (a cópia é conferida por tamanho e checksum antes de ser usada; a carreira atual é guardada antes, sem expulsar a cópia escolhida). Se precisar de ajuda, ele exporta o save **por iniciativa própria**; saves e dumps brutos nunca vão para o GitHub nem para o PR — para teste, use uma fixture sanitizada.
2. Carregue localmente: as migrações reparam campos inválidos sem descartar o restante.
3. Se ainda falhar, rode os testes com o save como fixture para achar o campo; corrija a migração, nunca o save à mão sem registro.
4. Devolva o save reparado e adicione o caso aos testes.

**Coleta Leaguepedia gravou dados ruins:** `git revert` do commit do snapshot; o teste `leaguepedia.test.mjs` protege IDs e identidade.

**Perda do repositório remoto:** recrie a partir de um clone local (`git push --mirror`). Reconecte a Vercel ao novo repositório.

**Comprometimento de conta (GitHub/Vercel):** revogar tokens e sessões, ativar 2FA, revisar commits e deployments recentes, voltar ao último deploy confiável.

## Quando houver servidor
- Backup nativo da tecnologia escolhida, em destino autorizado pelo titular, isolado, cifrado e com controle de acesso; nunca dumps no GitHub/Actions. Restauração comprovada por drill periódico em cópia isolada; nada conta como recuperável sem drill bem-sucedido.
- Saves com versão e histórico das últimas N gravações por usuário para restauração pelo suporte.
- RPO 24 h / RTO 4 h são **metas documentais**, não medidas nem SLA. Antes do UT online (economia), revisar o risco econômico e medir RPO/RTO reais.
