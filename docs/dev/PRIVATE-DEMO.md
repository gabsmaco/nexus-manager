# Demo privada (playtest do titular)

Versão jogável sempre disponível no computador do titular, separada do desenvolvimento, da Live Demo automatizada e da produção. Pedidos: CHATGPT-REVIEW 7388055807 e 7388086599.

## Como jogar
Dê dois cliques em **DOM Esports Manager - Demo**, na Área de Trabalho.
- O atalho abre uma janela minimizada, que é o servidor local, e o navegador em `http://127.0.0.1:47610`.
- Para encerrar, feche essa janela.
- Não precisa de internet, terminal nem Git.

## Garantias
- **Origem da versão:** só entra na demo um **commit limpo** que passou em todos os gates:
  - regressão completa (reaproveitada se nada mudou);
  - build;
  - Live Demo aprovada para exatamente aquela árvore de código (`report.tree`);
  - CI do GitHub verde.

  Se algum gate falhar, a demo anterior continua como está.
- **Sessão aberta:** uma sessão em andamento nunca muda de versão no meio do jogo. O servidor fica preso à versão com que foi iniciado, e a nova vale no próximo duplo clique.
- **Saves:** ficam no navegador, na origem fixa `127.0.0.1:47610`, iguais em todas as versões e separados do desenvolvimento e da produção. Nada os apaga automaticamente; para outro teste, use "Nova carreira". As migrações de save do jogo valem normalmente.
- **Rede:** o servidor escuta só em `127.0.0.1` (este computador), sem porta pública.
- **Porta ocupada:** se outro programa estiver na porta, a demo avisa e não encerra nada.
- **Identificação:** o selo **DEMO PRIVADA**, no canto inferior esquerdo, mostra versão, SHA, data, estado do CI e notas curtas.
- **Rollback:** o diretório guarda as 3 últimas versões, mais a atual, a anterior e a de uma sessão aberta.

## Comandos (agente)
```sh
node tools/private-demo.mjs promote        # gates + publica a versão; mesmo SHA já ativo = nada a fazer
node tools/private-demo.mjs promote --local-only   # sem conferir o CI (o selo diz "não verificado")
node tools/private-demo.mjs status
node tools/private-demo.mjs rollback       # volta para a versão anterior
node tools/private-demo.mjs shortcut       # cria/atualiza o atalho (pasta Desktop real, inclusive OneDrive)
```
Diretório: `%LOCALAPPDATA%\DOM-Demo` (`releases/<sha>`, `current.json`, `launcher.mjs`, `launcher.log`).

## Limites
- **Arte de campeões:** imagens que dependem do Data Dragon usam o fallback local quando não há internet.
- **Ícone:** o atalho usa o ícone do Node, porque o projeto ainda não tem um ícone próprio em `.ico`.
