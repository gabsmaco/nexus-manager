# NEXUS Manager — instruções para agentes

Simulador próprio de gestão de equipes de League of Legends, em português (pt-BR). Site estático sem dependências de runtime, publicado na Vercel.

## Antes de mudar qualquer coisa
1. Leia `CHECKPOINT.md` (estado real e próximo ciclo), depois `ROADMAP.md` e `ARCHITECTURE.md`.
2. `git log --oneline -10` e `git status`: outro agente pode ter mudado o estado.
3. Rode a regressão offline (abaixo). Não comece sobre uma base vermelha sem registrar isso.

## Comandos
```sh
for t in tests/*.test.mjs; do node "$t" || break; done   # regressão offline, ~15 s
node build.mjs                                           # gera dist/ (o que a Vercel publica)
live-demo.cmd                                            # Live Demo visível (Windows); ver live-demo/README.md
node live-demo/run.mjs --ci                              # mesmo cenário, headless, sai com 1 se falhar
# Navegador (opcional): npm i --no-save playwright-core
# NEXUS_BROWSER="<caminho do Edge ou Chrome>" node tests/browser/smoke.mjs dist <pasta-de-prints>
```
Não há `package.json` nem passo de instalação. Python não é necessário localmente (só para `sync_leaguepedia.py` no CI).

## Regras do projeto
- **Branch:** trabalhe em `v0.4.2-match-engine`. `main` é produção: só recebe merge depois da homologação (ver `DEPLOYMENT.md`).
- **Commits pequenos**, um assunto por commit, com testes que realmente rodaram. Nunca relatar teste como aprovado sem ter executado.
- **Saves:** toda mudança de estado precisa de migração idempotente que tolere saves antigos e campos corrompidos (padrão: `migrateCareer`, `migrateGrowth`). Teste com save sem os campos novos.
- **Determinismo:** a lógica de jogo não deve usar `Math.random` diretamente; receba `rng` ou derive de hash do estado. Os testes dependem disso.
- **Dados reais × simulados:** nunca invente fato histórico. Idade vem de `birthdate`; se faltar, o valor é `null`, não estimado. Notas, potencial, reputação e patrocínio são simulados e a interface diz isso.
- **IDs, retratos e saves existentes são preservados.** O pacote `nexus-portraits.zip` tem SHA-256 fixado em `build.mjs`; não reenviar nem alterar.
- **Referências de terceiros:** `referencias/` (cópia do TransferLoL) é só para entender funcionalidades. Está no `.gitignore`. Não execute scripts de lá, não copie código, CSS, textos, sons, VFX ou fontes. Implementações são sempre próprias.
- **Leaguepedia:** respeite o rate limit (lote ≤ 5, espera de 12 s, sem retry agressivo). Atribuição CC BY-SA em `DATA-CREDITS.md`.
- **Sem serviços pagos** e sem cobrança real. Mecânicas predatórias (pay-to-win, loot boxes pagas) estão fora.
- **Arquivos novos de interface** precisam entrar em `index.html` **e** na lista `names` de `build.mjs`. Arquivos de lógica testável entram na lista de carga dos testes.

## Como estender
- **Lógica de jogo:** crie um módulo próprio (ex.: `career-growth.js`) que embrulha só a API pública `window.NexusEngine` (`E.player`, `E.train`, `E.simulate`, `E.initial`…). Não edite o miolo de `engine.js` sem necessidade.
- **Tela nova:** registre em `window.NEXUS_VIEWS` e adicione ao array `nav` (exemplo: `ui-career.js`). As ações próprias usam um listener `click` em fase de captura com `stopImmediatePropagation`.

## Live Demo
Se a Live Demo estiver aberta, cada `node build.mjs` recarrega a mesma aba mantendo o save de teste. Rode o build só depois de os testes passarem. Todo fluxo novo de interface deve ganhar um passo em `live-demo/run.mjs` (função `feature`).

## Ao terminar um ciclo
Atualize `CHECKPOINT.md` (commit, testes executados, falhas, próximo passo), `CHANGELOG.md` e `TEST-REPORT.md`. Se uma funcionalidade da matriz mudou, atualize `FEATURE-COMPARISON.md`.
