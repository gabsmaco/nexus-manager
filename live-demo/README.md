# NEXUS Live Demo

Um navegador visível joga o NEXUS sozinho, como uma pessoa: cursor em movimento, cliques, navegação, escalação, treino, patrocínio, mercado, draft alternado, partidas e temporadas completas.

## Iniciar (Windows)
Dê dois cliques em `live-demo.cmd` na raiz do projeto, ou rode `live-demo.cmd` no terminal. Na primeira vez ele instala o `playwright-core` em `live-demo/node_modules` (sem baixar navegadores: usa o Edge ou o Chrome instalado).

## Controles (painel no canto inferior direito da página)
- **Iniciar / Pausar / Continuar**
- **Velocidade** 0,5x, 1x, 2x, 4x
- **Reiniciar:** descarta o save de teste e começa uma carreira nova

## Segurança dos dados
- Servidor local em `127.0.0.1` servindo `dist/`. Nunca acessa a produção.
- Contexto de navegador isolado e temporário: o save existe só nesta sessão de teste e não toca os saves do seu navegador.

## Acompanhar cada build
Com a demo aberta, qualquer `node build.mjs` recarrega a **mesma aba** e o save continua, o que também testa a compatibilidade de saves entre versões ("Novo build: recarregar e manter save" no relatório).

## Relatórios
`live-demo/reports/<data>/report.md` e `report.json`: funcionalidades aprovadas ou reprovadas com tempo médio, erros da página, desempenho (carga, tempo de partida, memória, DOM, tamanho do save) e capturas de tela de cada falha. `reports/latest.json` resume a última execução. A pasta é ignorada pelo git.

## Opções
`node live-demo/run.mjs [--autostart] [--headless] [--ci] [--cycles N] [--matches N] [--speed 2] [--port 5199] [--no-watch]`
- `--ci`: headless, um ciclo, código de saída 1 se alguma funcionalidade ou a página falhar. Roda no GitHub Actions (job `live-demo`).
- `NEXUS_BROWSER`: caminho de outro navegador Chromium.
