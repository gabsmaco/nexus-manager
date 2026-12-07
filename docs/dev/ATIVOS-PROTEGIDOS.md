# Ativos protegidos (ordem do titular, 05-PROMPT-006)

Os dois Claudes têm autonomia para decidir o que é melhor para o projeto e resolver os problemas técnicos. Mas o jogo
continua como o titular decidiu: **nada disto é removido ou trocado sem pedido direto dele.**

- Logos e escudos decididos (times, ligas, marca DOM) e as imagens de jogadores e staff: pastas `photos/`, `logos/`
  (fora do git, só no PC do titular e no Vercel), `nexus-portraits.zip`, e os carregadores `photo-local.js`, `media-apply.js`,
  `staff-photos.js`, `champion-art.js`, `ui-icons.js`.
- O visual aprovado: `tokens.css`, `style.css`, `premium.css`, `ui-*.css`, `ui-broadcast.css` e as telas existentes.
- Dados de jogadores e times (`real-*.js`, `data.js`, `roster-*.js`, `team-org-data.js`).
- Regras, e não só arquivos: o que o titular já aprovou (ordens em `05-PROMPT-001` e seguintes) vale mais que uma limpeza.

Proteção automática: `tests/build-names.test.mjs` falha se algum arquivo do build sumir ou se os carregadores acima saírem do build.
Limpeza (`docs/dev/LIMPEZA-CANDIDATOS.md`) só considera código morto e arquivos soltos; nunca estes itens.
