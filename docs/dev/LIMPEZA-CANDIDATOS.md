# Candidatos a limpeza (não removidos; decisão de quem integra)

Levantamento em 2026-12-07 sobre a base `52ff5c5` (arquivos da raiz sem nenhuma referência em outros arquivos versionados):

| Arquivo | Observação | Sugestão |
|---|---|---|
| `NEXUS_GITHUB_MIGRACAO.zip` | resto da migração para o GitHub; `*.zip` está no `.gitignore` | tirar do repositório (`git rm --cached`) e guardar fora |
| `verify_photos.py` | script solto que confere os retratos; nenhum teste ou workflow o chama | mover para `tools/` (mexe com os retratos protegidos: não remover) |
| `.gitattributes` | sem referência, mas é configuração do git | manter |

Já removido neste ciclo: `col-battle.js` e seus ganchos (protótipo de iframe rejeitado pelo titular).

Pendentes de decisão do titular (não do código): material do Muse removido do fluxo (`monitor-visual-cyberpunk`, `redesign-handoff`).
`dist/` não é versionado (está no `.gitignore`). `docs/media/capturas/*` (21 imagens) e `prototypes/central/*` são arquivos de referência; manter até o Claude Code confirmar que não servem. Ativos protegidos: ver `docs/dev/ATIVOS-PROTEGIDOS.md`.
