# Protótipos da Central (não funcionais)

Três direções visuais para a escolha do responsável, depois da reprovação da Central V3 (CHATGPT-REVIEW 7355841794).
São páginas estáticas próprias (HTML, CSS e SVG, sem dependências), **fora do build**: não entram em `dist/` nem na Vercel e não mexem no motor.
Os dados são ilustrativos, tirados do save de teste. As fotos vêm do pacote do projeto e só aparecem depois de rodar `node build.mjs` (caminho `../../dist/photos`). Os escudos são iniciais, porque não há escudo autorizado.

| Arquivo | Direção | Ideia central |
|---|---|---|
| `a-hub.html` | A — Hub cinematográfico | O confronto como herói em tela cheia, navegação horizontal por modos e blocos ilustrados grandes, sem barra lateral |
| `b-editorial.html` | B — Clube editorial | Capa de jornal esportivo em papel e tinta: matéria de destaque com foto grande, quadro tático e navegação por seções do clube |
| `c-broadcast.html` | C — Broadcast competitivo | Preto com verde-limão de alto contraste, composição assimétrica, placar estilo transmissão, trilho numerado à direita e letreiro de notícias |

Abra os arquivos direto no navegador, em 1366×768. Nenhum deles é implementação: a escolhida (ou uma combinação) vira o padrão antes de qualquer replicação.

## V4 — DOM Premium (`v4-premium.html`)
Quarta proposta, pedida depois da avaliação do auditor (A 7/10, B 6/10, C 8/10; nenhuma aprovada). Junta:
- **de A:** a navegação horizontal, o hub com o confronto em destaque e a seleção de modos;
- **de B:** a voz editorial (entrevista, rumor e diretoria, cada um rotulado como ficção, não confirmado ou fictício);
- **de C:** os jogadores em destaque, a tipografia esportiva, o placar de transmissão e o letreiro.

Novidades próprias:
- cena de palco original em SVG (treliça, feixes de luz, telão de LED, plateia em silhueta, brilho e vinheta), no lugar de painéis chapados;
- paleta azul-noite com dourado, magenta e turquesa;
- retratos sobrepostos em grupo, sobre faixas diagonais;
- modos com ilustrações próprias;
- animação leve (feixes, telão e letreiro), desligada com `prefers-reduced-motion`;
- versão para celular.

Imagens do acervo novo examinadas para a V4 (IDs do `RELATORIO.csv`): 02 FC25-menu-carreira, 03 Valorant-Champions-home, 04 Overwatch-home, 06 FM24-Richmond, 07 WTCS-perfil-Eriksen, 18 Openfoot-news, 24 Tencent-LoL-confronto, 36 Tencent-LoL-cartas. Nenhuma arte ou código foi copiado.
