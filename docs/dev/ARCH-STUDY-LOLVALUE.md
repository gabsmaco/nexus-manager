# Estudo de arquitetura: LOLValue (LoL Map) × NEXUS

Este estudo atende à ordem do titular de 2026-12-04 e a CHATGPT-REVIEW 7422353524 (LOLVALUE-ARCH-01). É um texto próprio do NEXUS e não inclui código, CSS, textos, fontes nem imagens de terceiros.

## Material
- **ZIP do titular:** `Downloads/DOM_REVERSE/LOLVALUE_REVERSE_V2_2026-12-04T19-44-53-196Z_001.zip`, com 3.055.232 bytes.
- **Integridade:**
  - SHA-256 `8c60fce4b2d45230ae295a39c94eb7496d56c1efb88142d957071941d3a704a`;
  - a leitura pelo tar terminou sem erro;
  - 170 arquivos;
  - nenhum caminho sai da pasta.
- **Parte 002:** existe só como download incompleto do navegador (`Não confirmado 916999.crdownload`, 130 KB, começa com `PK`). Não foi validada nem usada.
- **Manifesto:** o ZIP não traz manifesto próprio. O inventário foi feito pelo Claude.
- **Cópias:**
  - acervo privado em `NEXUS — CREATIVE HUB/07-ENTREGAS-ZIP` (com SHA256SUMS conferido) e `09-ESTUDOS-TERCEIROS` (com LEIA-ME de direitos);
  - extração isolada em `C:\Users\alice\DOM-Reverse\lolvalue-v2-001`, fora do Git e fora da pasta do Gemini.
- **Nada foi executado.** Os bundles foram lidos como texto: contagem de símbolos e trechos de cabeçalho.

## O que é fato e o que é hipótese
| Afirmação | Situação |
|---|---|
| Build do tipo Create React App (webpack, `self.webpackChunklolvalue`, `main.<hash>.js`, chunks `<id>.<hash>.chunk.js`) | **confirmado** pelos nomes e pelo prelúdio dos chunks |
| React 18 (`createRoot` ×4, `react-dom`) | **confirmado** por símbolos no bundle |
| Estado por Context + useReducer (10 e 6 ocorrências) | **indício**: contagem de símbolos minificados, não arquitetura comprovada |
| Chunk 3693 (724 KB) = textos pt-BR do site inteiro | **confirmado**: o início do chunk é um dicionário `"nav.main":"Menu principal",…` |
| Lógica do mapa no chunk 7638 (64 KB): canvas, desfazer/refazer, passos, estado na URL (btoa/atob + `history.replaceState`) | **confirmado** por símbolos; o fluxo exato não foi reconstruído |
| Workers, service worker, IndexedDB | **não encontrados**. A ausência no material capturado não prova ausência no site |
| Testes e backend | **desconhecidos**: são artefatos compilados, não fonte original |

## Escopo equivalente
O LoL Map deles é um **planejador** (desenhar, posicionar campeões e sentinelas, passos, compartilhar). A DOM Arena é um **replay de partida simulada**. A comparação vale por técnica (carregamento, canvas, estado, cache), não pelo jogo inteiro contra uma página.

## Matriz comparativa
| Dimensão | LOLValue (evidência) | NEXUS (evidência) | Ganho para o NEXUS | Esforço | Risco |
|---|---|---|---|---|---|
| Modularização | chunks por rota e idioma (75 referenciados) | 69 IIFE em `window`, ordem manual no `index.html` e em `build.mjs` | baixo agora (sem bundler, por regra) | alto | alto |
| Carregamento | `defer`, preload da fonte crítica e da imagem LCP | 69 scripts síncronos no fim do body | **medido: −17% até o jogo ficar utilizável com `defer`** | baixo | baixo |
| Cache | nomes com hash de conteúdo | nomes fixos; Vercel revalida a cada visita | provável em revisitas (não medido em rede real) | médio | médio (exige `vercel.json` e só vale em produção, após homologação) |
| Dados | textos sob demanda por idioma | 7 arquivos de jogadores (~235 KB cada) no boot | provável, mas o motor lê os dados na inicialização | alto | alto (transversal) |
| Estado e eventos | Context/reducer; plano na URL | estado do save e telas por innerHTML com delegação de cliques | a ideia de "estado na URL" serviu ao DOM MAP LAB (minuto na URL) | baixo | baixo |
| Renderização | canvas para desenho livre; pointer events `passive`; ResizeObserver; rAF | DOM Arena com canvas + SVG + rAF; posições só de eventos do motor | camadas e passos inspiraram o MAP LAB | — | — |
| Determinismo e testes | desconhecidos | rng semeado; 80 testes offline; Live Demo com 49 funcionalidades; CI | vantagem do NEXUS | — | — |
| Dependências e terceiros | React + 2 scripts de analytics de terceiros | zero dependências de runtime, sem analytics | vantagem do NEXUS (privacidade e custo zero) | — | — |
| CPU/RAM | não medido: executar o bundle deles é proibido pela regra | não medido neste estudo | limitação registrada | — | — |

## No máximo 3 melhorias prioritárias
1. **`defer` em todos os scripts. Feita** em b7d8905.
   - **Medição:** mesma máquina, Edge headless, viewport 1366×768, sem cache, 7 rodadas alternadas, medianas.
   - **Resultado:**
     - jogo utilizável (fim de `html[data-boot]`): 764 → 637 ms;
     - carga total: 963 → 872 ms;
     - primeira pintura igual (364 × 340 ms);
     - 0 erros de página.
   - **Testes:**
     - `boot-shell` exige `defer` em todos os scripts;
     - `action-audit` aceita a tag com ou sem `defer`.
   - **Rollback:** reverter o commit.
2. **Nomes com hash no build + cabeçalho `immutable`.** Proposta, não aplicada.
   - Só tem efeito em produção, e produção espera a homologação.
   - Mexe no `build.mjs` (lista de nomes) e no `vercel.json`.
   - Medir em rede real depois do merge.
3. **Dados de jogadores depois do primeiro render.** Proposta para depois do BETA.
   - O motor e várias telas leem `NEXUS_REAL` na inicialização, então é refatoração transversal e precisa de aprovação do titular.

## DOM MAP LAB (missão 3)
- **Ferramenta:** `tools/map-lab.mjs`.
- **Fonte dos dados:** só a saída do motor (snapshots por minuto + feed), lida pelo mesmo modelo da DOM Arena (`arena-model.js`).
- **Visualização:**
  - ponto sólido = posição **simulada**;
  - tracejado = trajeto **interpolado** só para visualização.
- **Recursos:**
  - 12 regras automáticas;
  - comparação de versões do motor pela mesma seed, carregadas do Git sem checkout;
  - exportação de evidências.
- **Achado medido:** o snapshot é tirado no segundo 55 do minuto. Com esse alinhamento, 0 incoerências em 12 seeds.
- **Efeitos de decisão:** vêm de `tools/decision-effects.mjs` (v1-decisoes), sem duplicação.

## Limitações
- CPU/RAM e tempo de quadro do LOLValue não foram medidos (não executamos código de terceiros).
- O ganho do cache com hash depende da rede real.
- O material capturado pode não conter todos os chunks do site.
