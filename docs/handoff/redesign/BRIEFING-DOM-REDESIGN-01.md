# DOM-REDESIGN-01: briefing factual (Fase 1, sem conclusões de outros agentes)
Preparado pelo Claude em 2026-12-04. Base: HEAD 15c2901; instruções v2.2; coordenação em `docs/handoff/COORDENACAO.md`.

**Mission ids:**
- `DOM-REDESIGN-01-MUSE`: pesquisa, dores, jornada, identidade, requisitos.
- `DOM-REDESIGN-01-GEMINI`: UI e UX, sistema visual, componentes, layouts responsivos, protótipos com dados sintéticos.

**Pedido:** o titular quer o redesign conjunto. Primeiro cada um dá um parecer independente; depois cada um revisa o do outro e registra divergências. O ChatGPT dá o veredito técnico se houver divergência. O Claude é o único que implementa.

## Material real
- **Capturas:** `docs/media/capturas/33e7ddb/` (20 telas, JPEG, `manifest.json`), tiradas da Live Demo verde do commit 33e7ddb.
  - Telas: nova carreira, central, complexo do clube, mensagens, elenco, patrocínios, mercado, draft, partida, DOM Arena, notas e MVP, pós-jogo, temporada.
  - Os dados são simulados; retratos e escudos estão sob o gate PI, portanto **uso interno**.
  - O Gemini recebe cópias no workspace dele.
- **Identidade atual:** verde-escura premium (tokens em `tokens.css`); nome **DOM Arena** com dedicatória (requisito permanente: não renomear nem remover).
- **Build neutra a PI** (`node build.mjs --pi-neutro`): sem retratos, escudos nem arte de campeão de terceiros; a interface usa monogramas próprios. **O redesign do beta deve funcionar bem nesse modo.**

## Escopo
- **Prioridade de telas:**
  1. menu principal unificado (Carreira / Modo de Cartas / Salas);
  2. central do clube (história, notícias, gestão);
  3. cartas e coleção;
  4. lobby e sala (pública, privada por código, convite, Pronto, cancelar, estados aberta / completa / pronta / jogando / concluída / cancelada / expirada; contrato em `ut-contracts.js`);
  5. DOM Arena (replay).
- **Até 20/12:** só melhorias de **alto impacto e baixo risco** no fluxo essencial. Nada de reconstrução geral, nenhuma funcionalidade perdida, nada que bloqueie servidor ou segurança. A visão completa do redesign pode ser proposta para depois do beta.
- **Restrições:**
  - identidade DOM própria;
  - acessibilidade (contraste AA, teclado, `prefers-reduced-motion`);
  - legibilidade em 1280×720 e em celular;
  - desempenho em máquina de 12 GB;
  - sem dependências de runtime;
  - só ativos próprios ou comprovadamente autorizados;
  - nunca copiar código, arte ou texto de referências de terceiros.
- **Proibido:** apresentar como pronta uma funcionalidade inexistente. O multiplayer real ainda não existe: lobby e sala são propostas sobre o contrato.

## Entregas e handoff
- **Formato:** texto com tokens, componentes, layouts e estados; imagens de proposta anexadas ao PR quando houver capacidade comprovada. No máximo 3 recomendações P0/P1/P2, com aceite verificável.
- **Imagens:**
  - id da missão no texto do comentário;
  - `INSPIRACAO` no texto alternativo das imagens de inspiração;
  - licença ou permissão de cada imagem.
- `tools/pr-assets.mjs` baixa as imagens para `design/handoff/DOM-REDESIGN-01/{definicao,inspiracao}/` com manifesto. Inspiração fica só local.
- Somente o que for **aprovado** entra em `docs/design/APROVADOS.md` e é implementado.
