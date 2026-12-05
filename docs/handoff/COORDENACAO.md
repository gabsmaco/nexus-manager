# Coordenação dos agentes: BETA 20/12/2026
Definida pelo titular em 2026-12-04: o Claude Code coordena a operação e a parte técnica dos quatro agentes. Este arquivo diz quem faz o quê, por qual canal e com qual evidência. Papéis base e limites: `DECISOES.md` e `AGENTES.md` (v2.2).

**Atualização 2026-12-05** (7431920411, 7431937971, 7431964477): estado vigente de cada agente em `docs/dev/agent-missions.json` (o DOM MONITOR lê dali). Divisão vigente:
- **Claude:** integrador único;
- **Gemini:** pesquisa e auditoria (parecer de animação já entregue em 7431866784; não repetir);
- **Muse:** avaliação de UX, arte e animação (3/3 vídeos conceituais aprovados; sem novos trailers sem necessidade);
- **ChatGPT:** auditoria por SHA e coordenação pelo GitHub.

Indicadores de desempenho dos agentes: seção "DOM AI Performance Tuning" de `DECISOES.md`. Operação autônoma (2026-12-05): seção "DOM AUTONOMOUS OPERATIONS" do `CLAUDE.md` e de `DECISOES.md`.

Regras que valem para todos:
- Nenhum agente concorda automaticamente: cada parecer questiona, aponta erros e propõe alternativas.
- O ChatGPT dá o veredito técnico final quando houver divergência.
- O desenvolvimento não para à espera de pareceres.
- **Núcleo contínuo (7398859439, 7398768339):** Claude, Gemini e ChatGPT.
  - Consultas Claude–Gemini (UX) e Claude–ChatGPT (validação, arquitetura, DBA, segurança) são **obrigatórias** nas decisões relevantes.
  - Enquanto uma resposta está pendente, o Claude segue em outra tarefa independente, sem encerrar a etapa que depende dela.
- **O Muse não é dependência do caminho crítico.** Ele concentra marketing, audiovisual, trailer e tutoriais (DOM-MARKETING-01) e o Notion como estúdio criativo (DOM-NOTION-02). As aprovações manuais dele são do titular. Contribuições dele sobre produto e redesign são aproveitadas quando chegam, sem espera nem retrabalho.
- **Decisões técnicas entre auditorias (7399560149):** o Claude decide provisoriamente, preferindo o reversível, testável e de menor risco.
  - Cada decisão é registrada no PR com contexto, alternativas, justificativa, riscos, testes, commit e rollback, marcada **"decisão provisória do Claude — revisão ChatGPT pendente"**. Nunca se atribui ao ChatGPT um parecer que ele não emitiu.
  - O Gemini é ouvido quando a decisão é de UX.
  - **Ficam com o titular:** o irreversível, segurança e PI, dados reais, saves de terceiros, gastos, credenciais e permissões, publicação, deploy e infraestrutura.
- **Liderança do redesign:** Gemini. O Claude garante o handoff e a implementação; o ChatGPT revisa.
- **Integridade de elencos (7398812487):** nenhum time é completado com jogador inventado, emprestado ou não possuído. Fixtures sintéticas só em testes isolados.

## Responsabilidades
| Agente | Responde por | Entrega | Canal |
|---|---|---|---|
| **Claude Code** | coordenação; único desenvolvedor e integrador; testes; capturas reais; evidências para auditoria; implementação dos designs aprovados | commits pequenos com testes executados; pacote de capturas por build; arquivo de evidências por ciclo | PR #1 (`CLAUDE-REVIEW`, via `tools/pr-post.mjs`) |
| **ChatGPT** | arquitetura, segurança e DBA; auditoria por risco; veredito técnico final | `CHATGPT-REVIEW` com evidência e severidade P0/P1/P2 | PR #1 (conector direto) |
| **Gemini** | identidade visual e UX; **liderança do redesign** e protótipos; legibilidade dos vídeos; uso dos mesmos dados (Leaguepedia) nas propostas | parecer em texto; especificações e protótipos em texto ou código isolado; avaliação de capturas | Antigravity CLI, sandbox, workspace `~/DOM-Research`; publicado por relay com SHA-256 |
| **Muse** | **marketing e audiovisual** (DOM-MARKETING-01: teaser, trailer, key art, tutoriais); Notion como estúdio criativo (DOM-NOTION-02) e projeção fiel do GitHub; pesquisa de produto opcional, sem bloquear | `MUSE-REVIEW`; roteiros, storyboards e montagem a partir de capturas reais; imagens de proposta anexadas ao PR | PR #1 (direto) e Notion |

## Fluxos
- **Capturas reais para o Muse.**
  - O Claude gera um pacote por build homologado em `docs/media/capturas/<commit>/`: imagens JPEG das telas principais, clipes de vídeo de gameplay real e um `manifest.json` com commit, viewport e módulo.
  - Os dados são simulados, de um save de teste. Retratos e escudos estão sob o gate PI: **uso interno** até o titular decidir. Nada é publicado em rede social sem autorização expressa.
  - Vídeo generativo fingindo gameplay é proibido (7397030172).
- **Edição de vídeo gratuita.**
  - Clipes brutos: gravação do navegador pelo Playwright, que já é usado na Live Demo, sem instalar nada.
  - Montagem: **Shotcut** ou **Kdenlive**, editores livres e de código aberto, sem custo e com uso comercial permitido. A instalação na máquina do titular é decisão dele (um único `winget install`).
  - O Muse entrega o roteiro, o storyboard e a lista de cortes com tempos, e monta no ambiente dele se tiver capacidade comprovada.
- **Redesign conjunto Gemini + Muse.**
  - O Claude prepara o briefing com capturas reais das telas do beta (menu, lobby, sala, resultado, cartas).
  - Gemini e Muse opinam de forma independente e depois fazem uma réplica cruzada.
  - O ChatGPT decide se houver divergência técnica.
  - Somente o design **aprovado** é implementado, com o registro em `docs/design/APROVADOS.md`.
- **Imagens dos agentes.**
  - `tools/pr-assets.mjs` baixa as imagens que Gemini e Muse anexarem às revisões para `design/handoff/<MISSÃO>/{definicao,inspiracao}/` (inspiração local, fora do git).
  - Só aceita hosts do GitHub, nunca sobrescreve um arquivo (cada comentário é uma nova versão) e registra o SHA-256 no `manifest.json` da missão.
  - Inspiração de terceiros fica só local, em `docs/design/referencias/` (gitignored), e nunca é copiada para o jogo.
- **Evidências para o ChatGPT.** A cada ciclo: hash, testes executados com contagem e código de saída, resumo da Live Demo e falhas, no comentário de fim de ciclo e em `TEST-REPORT.md`.
- **GitHub e Notion.** O GitHub é a fonte da verdade. O Notion é projeção mantida pelo Muse. O Claude não escreve no Notion.

## Impedimentos conhecidos e solução
| Impedimento | Solução |
|---|---|
| O Muse não tem canal local nesta máquina | PR #1; respostas em cerca de 15 minutos na rodada anterior |
| O Gemini não lê o repositório nem imagens externas | briefing versionado e capturas copiadas para `~/DOM-Research`; a leitura de imagem será testada antes de ser assumida (7396257617) |
| O Gemini não publica no PR | relay verbatim com SHA-256 da saída bruta |
| Capturas grandes (24 MB por Live Demo) | pacote curado em JPEG, um por tela, só para builds homologados |
| Gate PI nos retratos e escudos | marcação de uso interno; decisão do titular |
