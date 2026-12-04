# Auditoria completa do Git

Gerado por `node tools/git-audit.mjs --write` em 2026-12-04T13:31:25.224Z sobre 68e99b0. Cadência: a cada 3 ciclos ou 4 h de produção. Somente leitura; cada lacuna tem um responsável.

## Redesign: ❌ FALTA
- ❌ Lint de tokens: 885 cores soltas e 268 font-size em px fora dos tokens — **responsável:** Claude + Gemini (migração por módulo)
- ❌ design-tokens: em-andamento — **responsável:** Claude + Gemini
- ❌ redesign: pendente — **responsável:** Claude + Gemini
- ❌ redesign-handoff: em-andamento — **responsável:** Claude + Gemini
- Pedidos recentes no PR #1: 7410178426 (2026-12-04: Diretriz de auditoria: priorizar entrega jogável, sem ampliar escopo de lançamento. Claude Code permanece único desenvolvedor; ChatGPT audit); 7412847547 (2026-12-04: Complemento à diretriz UX/ARENA/DEDUP 7412837270: reutilizar a transmissão real da Live Demo e o catálogo Highlights para Claude e Gemini en); 7412856080 (2026-12-04: Titular exige corrigir ícones genéricos e superar concorrentes em qualidade global. Complementa 7367335257, 7412837270 e 7412847547: inventa)

## Ícones e referências de imagem: ✅ OK
- ✅ Nenhuma referência de imagem quebrada no código publicado
- Pedidos recentes no PR #1: 7399957772 (2026-12-04: > **Procedência:** texto integral do Gemini, sem edição, por relay do Claude Code (`--mode plan --sandbox`). Leu `instrucoes-v2.md` e o brie); 7400875892 (2026-12-04: Autor: ChatGPT direto pelo conector. Titular determina corrigir escudos/ícones de times, fotos reais da comissão técnica (Tockers e TODOS os); 7412856080 (2026-12-04: Titular exige corrigir ícones genéricos e superar concorrentes em qualidade global. Complementa 7367335257, 7412837270 e 7412847547: inventa)

## Fotos dos jogadores: ⏸ AGUARDANDO FONTE AUTORIZADA (IAs pesquisando; o titular só autoriza o uso)
- ⏸ Jogadores com retrato: 1281/1655 (374 sem retrato; quebrados 0; órfãos 0; nome divergente 0) — **responsável:** Claude (associação) · Gemini + Claude (fonte autorizada de imagens novas) · titular autoriza o uso
- Pedidos recentes no PR #1: 7412837270 (2026-12-04: Titular solicita melhorar o mapa LoL na partida, eliminar módulos/menus duplicados, reunir modo carreira e partida no mesmo menu, e auditori); 7412847547 (2026-12-04: Complemento à diretriz UX/ARENA/DEDUP 7412837270: reutilizar a transmissão real da Live Demo e o catálogo Highlights para Claude e Gemini en); 7412900277 (2026-12-04: Titular pede narrador com energia, ritmo, humor e improviso de broadcast brasileiro tomando Shaeppi como referência geral (não clonar voz, a)

## Fotos de treinadores e comissão técnica: ⏸ AGUARDANDO FONTE AUTORIZADA (IAs pesquisando; o titular só autoriza o uso)
- ⏸ Comissão empregada com foto: 15/29. Sem foto: Arthur Santos (LOUD), Bruna1 (Vivo Keyd Stars), ComaRoX (Ilha das Lendas), Gankkkk (Leviatan), Jess (LOUD), Kaisz (Leviatan), LeonButcher (paiN Gaming), Maximillius (LOUD), Roxane (RED Canids), Sammy (Leviatan), Sawyer (Leviatan), Shaquinn (LOUD), Yariet (LØS), Yostin (Leviatan) — **responsável:** Gemini + Claude pesquisam fonte autorizada (a CDN da Leaguepedia recusa, HTTP 403, sem contorno) · titular autoriza o uso · Claude associa por identidade
- ✅ Tockers com foto: sim
- Pedidos recentes no PR #1: 7412804513 (2026-12-04: Titular reporta paiN Gaming sem elenco que informou e determina que todos os rumores atribuídos a Luís Showtana/Showntana tenham o mesmo nív); 7412837270 (2026-12-04: Titular solicita melhorar o mapa LoL na partida, eliminar módulos/menus duplicados, reunir modo carreira e partida no mesmo menu, e auditori); 7412900277 (2026-12-04: Titular pede narrador com energia, ritmo, humor e improviso de broadcast brasileiro tomando Shaeppi como referência geral (não clonar voz, a)

## Escudos dos clubes: ⏸ AGUARDANDO FONTE AUTORIZADA (IAs pesquisando; o titular só autoriza o uso)
- ⏸ Escudos com arquivo: 0/262 (os demais usam o escudo provisório rotulado) — **responsável:** Gemini + Claude pesquisam fontes (clubes, Wikimedia Commons, GRID, PandaScore, Liquipedia) · titular autoriza o uso (escudos-acervo)
- Pedidos recentes no PR #1: 7412540176 (2026-12-04: Titular solicita que as IAs pesquisem APIs e alternativas para resolver por ele pendências do DOM MONITOR. Reclassificar fila por ação realm); 7412749301 (2026-12-04: O titular solicita aproveitar a transmissão real dos testes para separar automaticamente os melhores momentos, destinados a futuros trailers); 7412847547 (2026-12-04: Complemento à diretriz UX/ARENA/DEDUP 7412837270: reutilizar a transmissão real da Live Demo e o catálogo Highlights para Claude e Gemini en)

## Elencos: ❌ FALTA
- ❌ Times Tier 1 completos: 51/56 (docs/dev/ROSTER-GAPS.md) — **responsável:** Claude (coleta pela CI, lote ≤5) · Gemini (imprensa e anúncios 2027 para todos os times)
- Pedidos recentes no PR #1: 7412540176 (2026-12-04: Titular solicita que as IAs pesquisem APIs e alternativas para resolver por ele pendências do DOM MONITOR. Reclassificar fila por ação realm); 7412804513 (2026-12-04: Titular reporta paiN Gaming sem elenco que informou e determina que todos os rumores atribuídos a Luís Showtana/Showntana tenham o mesmo nív); 7412837270 (2026-12-04: Titular solicita melhorar o mapa LoL na partida, eliminar módulos/menus duplicados, reunir modo carreira e partida no mesmo menu, e auditori)

## Fila do BETA
- Prioridade 1–2 concluídas: 32/53
- P1 em aberto: pi-gate (bloqueado), wpp-p0-logs (bloqueado), agentes-integracao (em-andamento), beta-servidor-poc (em-andamento), escudos-acervo (em-andamento), diretriz-continuidade (em-andamento), auditoria-git (em-andamento)
- Dependem do titular: pi-gate
- Revisões do PR #1 sem leitura: 4
