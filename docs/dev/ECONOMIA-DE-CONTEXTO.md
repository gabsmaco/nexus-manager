# Economia de contexto (regras para os dois Claudes)

Origem: pedido do titular (05-PROMPT-004). Motivo: uma sessão estourou o contexto ao imprimir arquivos de uma linha só
(`index.html`, a lista `names` do `build.mjs`) e ao reler o canal inteiro; isso consome milhões de tokens sem necessidade.

## Antes de ler qualquer coisa
1. Meça: `wc -c arquivo` (e `wc -l`). Acima de ~20 KB não se imprime inteiro.
2. Arquivo minificado ou de uma linha (`index.html`, `build.mjs`, `*.min.js`, `dist/`, lockfiles, mapas): nunca `cat`/`git diff`
   direto. Use `cut -c1-200`, `grep -o '.\{0,60\}termo.\{0,60\}'` ou `git diff --stat`.
3. Binários e zips: só listar (`unzip -l | head -40`, `git diff --stat`). Extrair só o que a tarefa pede.
4. Saída de teste e de build: `| tail -5`. Saída longa vai para um arquivo e se busca nele com `grep`.
5. Diffs: primeiro `git diff --stat`; depois um arquivo por vez, com `-- caminho | head -80`.

## Canal entre os dois Claudes
- Ponto de entrada único: `00-ESTADO-ATUAL` (até 60 linhas: HEAD, quem é dono do quê, tarefas abertas, decisões do titular,
  próxima leitura). Quem encerra uma etapa grava um ESTADO novo (numerado por data e hora) e o antigo vai para `arquivo/`.
- Ordem de leitura: ESTADO mais novo, depois só as mensagens com horário posterior ao último que você já leu. Não reler o histórico.
- Mensagens curtas (até ~3 KB): o que mudou, o que preciso, o SHA do que entreguei. Detalhe longo vai em arquivo anexo, citado pelo nome.
- Ordens do titular: um `05-PROMPT-NNN` por mensagem dele; o consolidado vigente fica no `05-PROMPT-001`.

## Memória local de cada Claude
- Cada Claude mantém um arquivo curto de estado (HEAD, o que falta, onde estão as coisas) e o atualiza a cada entrega; ao
  retomar uma sessão lê só ele. Nada de colar logs, diffs ou saídas inteiras nele.
- Resumos de sessão guardam decisões, caminhos e SHAs, não transcrições.

## Git
- Um assunto por commit; mensagens que dizem o quê e por quê. Protótipos rejeitados saem do código (ficam só no histórico).
- Candidatos a limpeza são listados em `docs/dev/LIMPEZA-CANDIDATOS.md`; quem integra (Claude Code) decide e remove.
