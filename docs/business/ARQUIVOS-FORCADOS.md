# Arquivos versionados à força apesar do .gitignore (Lote L, item 7)
`.gitignore` ignora `photos/`, `logos/` e `*.zip`, mas o repositório contém, de propósito:
| Arquivo | Por quê | Observação |
|---|---|---|
| `nexus-portraits.zip` | Pacote V12 com 1281 retratos hospedados pela build. O `build.mjs` confere o SHA-256 fixo e recusa outro conteúdo. | Não reenviar nem alterar (regra do projeto). Imagens de terceiros: origem por arquivo em `media-provenance-files.json`. |
| `NEXUS_GITHUB_MIGRACAO.zip` | Pacote da migração inicial para o GitHub. | Histórico; não é usado pela build. Decisão de manter ou arquivar é do Gabriel (não apago). |
| `photos/*.webp` (6 arquivos) | Retratos adicionados com `git add -f` antes de o pacote existir. | Também estão no pacote V12; mantidos. |
`logos/` (256 escudos) fica só na máquina do titular e entra na build; não está no Git.
Se o repositório virar privado ou for auditado, esta é a lista de exceções ao `.gitignore`.
