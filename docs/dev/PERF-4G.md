# Desempenho em celular lento (plano 100, item N): só medição

Ferramenta: `tools/perf-measure.mjs` (serve `dist/` local com gzip como a Vercel, emula 4G lento de 1,6 Mbit/s, 150 ms de latência e CPU 4× mais lenta pelo DevTools; tela de 390 px, toque). Nenhum código do jogo foi alterado. Medido em 09/12/2026, nesta máquina (Edge headless), 3 execuções por modo.

| Visita | Transferido | Requisições | DOMContentLoaded | load | Tela utilizável | Long tasks (>50 ms) |
|---|---|---|---|---|---|---|
| fria (mediana) | 1,07 MB | 149 | 7,6 s | 8,5 s | 8,5 s | 8 (2 316 ms) |
| quente (mediana) | 0,00 MB | 150 | 2,6 s | 2,7 s | 2,7 s | 5 (1 729 ms) |

Variação entre as 3 execuções: no máximo 0,1 s (estável).

## O que dá para dizer
- **Peso:** 135 arquivos de texto, 3,56 MB brutos e 0,92 MB comprimidos. Os 7 `real-players-N.js` somam cerca de 450 KB comprimidos (quase metade); `engine.js` tem 25 KB.
- **Requisições:** 149 (114 scripts). Com o 4G emulado, a latência de 150 ms por requisição pesa mais que a banda. Na Vercel o HTTP/2 multiplexa, então o servidor local deste teste é mais pessimista nesse ponto.
- **CPU:** cerca de 2,3 s de tarefas longas com CPU 4× mais lenta (aproximadamente 0,6 s num celular médio atual), na carga fria; 1,7 s na quente, ou seja, a maior parte é execução de script (parse dos dados e do motor), não rede.
- **Segunda visita:** sem transferência (cache de 1 h do teste; na Vercel o cache depende dos cabeçalhos do `vercel.json`), mas ainda 2,7 s até a tela utilizável, porque os scripts rodam de novo.

## O que NÃO foi medido
- Fotos e escudos do beta (a build local não os tem; entram sob demanda). O custo real com as imagens do beta é maior.
- Rede real, aparelho real e Safari/iOS. A emulação do Chromium é uma aproximação.
- Pico de memória e bateria.

## Candidatos a otimização (nada aplicado, a decidir depois de medir cada um)
1. Carregar os `real-players-N.js` sob demanda ou em um único arquivo comprimido por região, em vez de 7 scripts na carga fria.
2. Adiar o que não aparece na primeira tela (DOM Arena, 3D, módulos do Ultimate) com carga preguiçosa.
3. Cabeçalhos de cache longos com nome versionado dos arquivos, para a visita quente não revalidar.
4. Reduzir o parse inicial dos dados (por exemplo, `JSON.parse` de string em vez de literais JS).

Critério de aceite para qualquer mudança: repetir esta medição e comparar com a tabela acima, com a regressão verde e o save intacto.
