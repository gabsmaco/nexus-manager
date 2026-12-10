# DOM Esports Manager (NEXUS Manager)

Simulador de gestão de equipes de League of Legends, em português (pt-BR), feito por fã. Site estático, sem dependências de execução, com carreira, Ultimate Team, DOM Arena (partida animada) e draft de transmissão. Dedicado ao DOM.

**Projeto de fã, sem afiliação nem licença da Riot Games ou dos clubes.**

## O que é próprio e o que é de terceiros
- **Próprio (todos os direitos reservados, ver `LICENSE`):** o código do jogo, o motor de partidas, a interface, a documentação e as ferramentas.
- **De terceiros (não cobertos pela licença do projeto, ver `THIRD-PARTY-NOTICES.md`):** three.js e Draco (bibliotecas), ícones de posição do game-icons.net, dados da Leaguepedia (CC BY-SA 3.0), ícones de campeões do Data Dragon da Riot, escudos, logos e fotos de times e pessoas, e serviços como Firebase e PandaScore.
- Notas, potencial, reputação e patrocínios são **simulados**; datas e vínculos reais vêm das fontes citadas.

## Para quem desenvolve
Instruções de trabalho em `CLAUDE.md`; estado atual em `CHECKPOINT.md`; arquitetura em `ARCHITECTURE.md`; mapa de arquivos em `docs/dev/INDEX.md`; camadas e "onde mexer em cada coisa" em `docs/dev/MAPA-DO-CODIGO.md`. Não há `package.json`.
```sh
for t in tests/*.test.mjs; do node "$t" || break; done   # testes offline (a regressão completa leva cerca de 19 min em sequência ou 9 min com `node tools/regress.mjs --jobs 3`)
node build.mjs                                           # gera dist/
```

## Contato, créditos e remoção
Página de contato do jogo (`contato.html`) e página legal (`legal.html`). Pedidos de remoção ou correção: assunto "Denúncia/Remoção".

## Dados
Fontes: [Leaguepedia](https://lol.fandom.com/wiki/League_of_Legends_Esports_Wiki) (atribuição CC BY-SA em `DATA-CREDITS.md`) e [API da Leaguepedia](https://lol.fandom.com/wiki/Help:Leaguepedia_API).
