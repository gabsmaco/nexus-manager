> **CANCELADO em 2026-12-04** por decisão do titular (CHATGPT-REVIEW 7418559334). O código da ponte foi removido do repositório; este documento fica só como histórico. Pedidos do titular: Notion (Muse).

# Piloto WhatsApp (opção A, não oficial): instruções locais

## Diagnóstico das reconexões sem QR (ciclo 61)
**Evidência do titular (7366658454):**
- `--set-owner` salvou com DPAPI;
- `--selftest` passou duas vezes;
- `bridge.test` passou;
- o `--run` reconectou em 2/4/8/16 s **sem QR**, num terminal **elevado**.

**Causa provável (revisão estática, não confirmada em conexão real):** o Baileys 6.7.24 traz embutida a versão do WhatsApp Web `2.3000.1043857760`, de julho de 2026. O servidor costuma recusar um cliente desatualizado com *Connection Failure* (405) **antes** de enviar o QR, e a ponte antiga tentava de novo sem registrar o código.

**Correções:**
- **Versão atual:** `--run` pergunta a versão atual a `web.whatsapp.com`, pela função do próprio Baileys, por TLS com certificado verificado. Se a consulta falhar, usa a embutida e avisa.
- **Diagnóstico sanitizado:** cada desconexão vira fase + código + classe + ação em `.cache/bridge-diag.json`, que aparece no `--status`, sem texto de erro, número, QR ou credenciais.
  - Classes: rede, TLS, permissão do isolamento, versão recusada, sessão etc.
  - 405, 403, 440, 500, 411 e TLS **param na hora**, sem insistir.
  - Rede tenta até 4 vezes com espera crescente.
  - 515 (pedido normal de reinício logo após escanear o QR) reconecta uma vez.
- **9º dígito:** contas brasileiras antigas têm o identificador do WhatsApp **sem o 9º dígito**. Antes, isso faria a ponte recusar a sua própria conta e apagar a sessão. Agora a comparação aceita só essa equivalência; qualquer outra diferença falha fechado.
- **Administrador:** `--run` **recusa terminal de administrador**.
- **Aviso experimental:** o aviso do `--allow-net` foi silenciado. O isolamento continua igual.

## Estado e gate de pareamento (ciclo 69): fonte única
**Etapa 1 (pareamento local) CONCLUÍDA em 2026-12-03, iniciada pelo titular:**
- 05:07 UTC: QR, reinício 515 e conexão com a identidade do titular conferida;
- a primeira mensagem de teste foi recusada: o LID próprio chega depois do `open` no Baileys 6.7; corrigido em c0043d4;
- 05:13 UTC: depois de reiniciar a ponte, `@claude teste do piloto` entrou na fila; a resposta via `--reply` foi entregue. **Homologada** pelo titular com evidência visual (02:13 Bahia) e registrada em 7368552659.

Mensagens de outras conversas (31) foram recusadas, como esperado.
- 06:17 UTC: desconexão 500 (`sessao-invalida`, sessão rejeitada pelo servidor); a ponte parou sozinha, como projetado, sem loop e sem apagar a sessão. Na próxima vez: tentar `--run`; se pedir QR ou repetir 500, `--revoke` e parear de novo. Observar se o 500 se repete (causa não confirmada: pode ser a sessão encerrada pelo celular ou pelo servidor). **Etapa 2 (canal issue #2) ainda não testada:** depende do token estreito.

**Estado (03/12, 13:30 UTC):** etapa 1 homologada; reconexão local após o 500 confirmada pelo titular; etapa 2 liberada para um teste controlado (7379795456), aguardando a seleção correta do repositório no token.

**Duas etapas separadas (7368086970, 7368164796):**
1. **Pareamento local, sem canal GitHub:** `--run` (sem `--channel`). Prova só que o aparelho pareia, a identidade confere e uma mensagem de teste entra na fila e recebe resposta manual (`--reply`). **Não depende do token estreito.**
2. **Integração ponta a ponta com o canal (issue #2):** `--run --channel`. Depende do token estreito (ação abaixo) e da verificação de escopo. Só esta etapa prova o fluxo WhatsApp → GitHub → ChatGPT/Claude → WhatsApp.

Nenhuma das duas é dada como funcionando antes de um teste real com evidência sanitizada.

**Ciclo 68 (ajustes da auditoria 7368164796):**
- identidade por geração de socket: nada entra nem sai antes do `open` validado ou depois de um `close`; a identidade é limpa ao fechar ou trocar de socket;
- o destino precisa ser o chat do próprio titular (`remoteJid` = número ou LID do titular, ou LID cujo alias é o titular); `senderPn` sozinho não prova nada, então `fromMe` em conversa alheia é recusado;
- reconexão, entrega e sincronização em voo único; trava de instância única (`.cache/bridge.lock`, assumida se o PID anterior morreu);
- QR obsoleto removido ao desconectar; a janela única do QR avisa quando ele expira e mostra o novo;
- entrega sem garantia de exactly-once: uma queda entre o envio e o registro pode repetir ou perder uma resposta (não é exactly-once);
- o canal confere o escopo do token antes de sincronizar: sem escopos clássicos e alcançando **só** este repositório; senão, o canal fica desligado.

**Ação única do titular para a etapa 2 (opcional, quando quiser):** no GitHub, Settings → Developer settings → Fine-grained tokens → Generate new token; *Repository access*: **Only select repositories** → `gabsmaco/nexus-manager`; *Permissions*: **Issues: Read and write** e **Metadata: Read** (obrigatório, vem marcado); nada mais, sem Contents; validade curta. Depois, no PC: `node tools/bridge/bridge.mjs --set-channel-token` e cole o token **só nesse terminal** (sem eco). Nunca envie o token por chat, PR ou WhatsApp.

| Item do gate | Situação |
|---|---|
| 1. Classificador sem códigos crus (7367182706) | feito: só códigos de listas fechadas; fase, código e ação do diagnóstico validados; teste com injeção |
| 2. Identidade no canal (7367351594) | feito: só comentários do ID de usuário autenticado. O papel `autor=` é lógico, porque ChatGPT e Claude usam a mesma conta; nada no canal autoriza ação sensível |
| 3. Dados mínimos | feito: pedidos com aparência de segredo ficam retidos no PC; números são removidos; o piloto é só para mensagens de teste. O texto postado fica guardado na issue privada do GitHub |
| 4. Escopo da credencial | feito no código: o canal recusa a credencial ampla do Git (OAuth com `repo, workflow, gist, read:org`) e só usa um token **fine-grained** deste repositório (Issues), salvo com `--set-channel-token` (DPAPI). Sem esse token, o canal fica desligado e a ponte funciona sem ele |
| 5. Documentação coerente | feito: esta seção substitui as instruções anteriores |
| 6. Horário das mensagens | feito: horário ausente, inválido ou futuro é recusado, sem trocar pelo relógio local |
| Liberação | **pendente:** auditoria do ChatGPT sobre este commit |

**Condições do teste real consentido, quando o gate for liberado:**
- terminal comum, sem administrador;
- número já salvo com DPAPI;
- Defender inalterado;
- uma única mensagem de teste (`@claude teste do piloto`), sem segredos;
- se falhar, só a saída sanitizada de `--status` vai para o PR.

**Canal privado (issue #2):** `--run --channel` sincroniza a cada 2 min, só com o token estreito.
- **Envio:** cada pedido é postado uma vez, com a janela de auditoria (minuto 30, horário da Bahia) e o prazo de prioridade do ChatGPT (65 min).
- **Respostas:** cada comentário é aplicado no máximo uma vez; comentários editados são ignorados; uma resposta sem `ack` assume o pedido de forma atômica.
- **Avulso:** `GH_TOKEN=… node tools/bridge/channel-sync.mjs --dry` mostra o plano sem postar.

## Roteiro curto para o titular (03/12)
Estado em 2026-12-03:
- dependências **já instaladas** pelo lockfile (`npm ci --ignore-scripts --omit=optional`), com `npm audit` mostrando 0 vulnerabilidades;
- **etapa 1 homologada** (pareamento local em 03/12); etapa 2 (canal) em andamento.

**Estado:** veja "Estado e gate de pareamento" acima. O Defender continua desligado e inalterado por instrução do titular.

1. `node tools/bridge/bridge.mjs --set-owner`: digite o número; ele **não aparece na tela** e fica cifrado com DPAPI em `.cache\bridge-owner.dpapi`, com acesso só do seu usuário. Se você já criou `.cache\bridge.env`, use `--migrate-owner`.
2. `node tools/bridge/bridge.mjs --selftest`: confere as versões e a API do Baileys, gera um QR de teste e testa a fila, **sem conectar**.
3. `node tools/bridge/bridge.mjs --run`: o QR abre sozinho numa janela local (`.cachebridge-qr.html`), que se atualiza quando expira e some ao conectar. a ponte roda num **processo isolado** pelo Permission Model do Node. Ela lê só `tools\bridge` e `.cache`, escreve só em `.cache`, e não pode abrir outros programas nem workers. Abra `.cache\bridge-qr.png` e escaneie em WhatsApp → Aparelhos conectados → Conectar um aparelho.
4. No chat "Mensagem para você": `@claude teste do piloto`. Em outro terminal:
   - `node tools/bridge/bridge.mjs --list`;
   - `node tools/bridge/bridge.mjs --reply <id> "recebido"`.
5. **Reinício:** Ctrl+C, depois `--run` de novo. A sessão fica em `.cache\bridge-auth` e reconecta sem QR.
6. **Emergência:** `--kill` para tudo; `--revoke` e a remoção do aparelho no celular encerram a sessão.

**Limites atuais:**
- o canal privado do ChatGPT e do Claude foi autorizado e criado (issue #2, protocolo `[DOM-BRIDGE v1]`), mas ainda **não é alimentado pelo WhatsApp**: ChatGPT↔WhatsApp não está funcional;
- a criptografia em repouso (DPAPI) não protege contra programa malicioso rodando no seu usuário, administrador ou sessão desbloqueada, e não é anonimato;
- nada impede o bloqueio do número.

Autorizado pelo titular em CHATGPT-REVIEW 7365659811, ciente do risco. A integração usa o Baileys, que **não é oficial**: o número pode ser bloqueado pelo WhatsApp, e nada aqui impede isso nem contorna controles. Se surgir um risco crítico, o piloto para e o ocorrido é relatado no PR. A ponte é um processo separado do jogo e da Vercel e roda sem privilégios de administrador.

## O que a ponte faz (MVP)
- **Entrada:** recebe só o que **você** escreve no chat **"Mensagem para você"** do seu próprio WhatsApp. O número pareado é o seu, então a ponte é a sua conta. Mensagens de terceiros, grupos, listas, canais e conversas suas com outras pessoas são ignoradas, e o histórico não é sincronizado.
- **Fila:** guarda cada mensagem como **dado** numa fila local SQLite (`.cache/bridge.sqlite`).
  - nada é executado;
  - links e textos com aparência de comando continuam sendo só texto.
- **Respostas:** chegam no mesmo chat, marcadas com `🤖 DOM Bridge · Claude:` ou `· ChatGPT:`. A ponte lembra os IDs enviados para nunca reler a própria resposta.
- **Prioridade:** o ChatGPT responde primeiro. O Claude responde depois de 65 min ou quando a mensagem começa com `@claude`. O canal do ChatGPT depende da issue privada dedicada, que ainda **aguarda sua autorização**; até lá, só o Claude responde, pelo comando `--reply`.

## Proteções
| Item | Como |
|---|---|
| Allowlist | um único número: o seu, cifrado com DPAPI (CurrentUser) em `.cache/bridge-owner.dpapi`, com ACL só do usuário. Nunca vai para argumentos, ambiente, Git ou logs; chega ao processo isolado pelo stdin. Se a conta pareada não for a sua, a sessão é apagada |
| Isolamento | `--run` inicia a ponte com `--permission`: leitura só de `tools/bridge` e `.cache`, escrita só em `.cache`, sem processos filhos, workers, addons ou FFI. A rede é só de saída |
| Portas e TLS | nenhuma porta de entrada; a verificação de certificados nunca é desligada (`--run` recusa `NODE_TLS_REJECT_UNAUTHORIZED=0`) |
| Validação | só texto; até 2.000 caracteres; caracteres invisíveis e de direção removidos |
| Anexos e links | anexos e mídia recusados; links para executáveis (`.exe`, `.ps1`, `.apk`, `.bat`, `.js` etc.) recusados |
| Limite | 6 mensagens por minuto e 60 por dia |
| Fila | ID único (duplicatas ignoradas), lease atômico com expiração, 3 tentativas de envio, retenção de 30 dias |
| Kill switch | `node tools/bridge/bridge.mjs --kill` para a ponte em até 5 s e bloqueia novas execuções; `--unkill` libera |
| Revogação | `--revoke` apaga a sessão local. Depois, no celular: WhatsApp → Aparelhos conectados → remover "DOM Bridge" |
| Logs | só horário, ID e estado; o número aparece mascarado (`+55•••00`) |
| Segurança do PC | configuração do Windows preservada: o Defender **está desligado** e, por instrução do titular, não é alterado; nenhuma exclusão, driver ou antivírus extra |

**Dependências:** fixadas em versões exatas em `tools/bridge/package.json`, com `package-lock.json` (143 pacotes).
- **Baileys 6.7.24:** a GHSA-qvv5-jq5g-4cgg (crítica, CVE-2026-48063) afeta versões < 6.7.22.
- **`npm audit`:** 0 vulnerabilidades em 2026-12-03.
- **Licenças:** `libsignal` é GPL-3.0. O uso aqui é local e não distribuído, e nada disso entra no jogo nem no build.

## Pareamento (feito por você, no PC)
1. **Configurar o número**, sem enviá-lo por chat nem pelo GitHub: `node tools/bridge/bridge.mjs --set-owner`. Para remover: `--forget-owner`, que não é apagamento forense.
2. **Instalar as dependências da ponte.** As versões ficam fixadas pelo lockfile, os scripts de instalação não rodam e os binários opcionais de imagem não são baixados:
   ```sh
   cd tools/bridge && npm ci --ignore-scripts --omit=optional && npm audit && cd ../..
   ```
3. **Iniciar:**
   ```sh
   node tools/bridge/bridge.mjs --run
   ```
   Abra `.cache/bridge-qr.png` e escaneie em WhatsApp → Aparelhos conectados → Conectar um aparelho. O QR é apagado depois da conexão.
4. **Mensagem de teste consentida:** no chat "Mensagem para você", escreva `@claude teste do piloto`.
   - `node tools/bridge/bridge.mjs --list` mostra a mensagem na fila;
   - `node tools/bridge/bridge.mjs --reply <id> "recebido"` envia a resposta para você.
5. **Parar:** Ctrl+C, ou `--kill`. **Revogar:** `--revoke` e a remoção do aparelho no celular.

## Testado sem WhatsApp
`tests/bridge.test.mjs` usa um número fictício e cobre:
- mensagens maliciosas simuladas: terceiros, grupo, anexo, texto longo, link executável, caracteres bidi, injeção de comando como texto, eco da própria resposta;
- limite de mensagens, prioridade ChatGPT/Claude e autoria das respostas;
- fila: duplicata, lease único, expiração, tentativas limitadas, entrega idempotente e retenção.

O pareamento real e a mensagem de teste dependem de você e ainda não aconteceram.

## Comandos locais e ritmo do canal (ae93721)
- **Comandos locais:** no seu próprio chat, envie `/status`, `/progresso`, `/testes` ou `/ajuda`. A ponte responde sozinha, como *DOM • Sistema*, sem passar pelo ChatGPT nem pelo Claude, com a versão do código, o tempo no ar, a fila, o último ciclo e a última regressão. Qualquer outro texto continua indo para a fila.
- **Ritmo do canal:** a issue #2 é sincronizada a cada 30 s enquanto há pedido ou resposta pendente, a cada 2 min quando não há nada pendente, e 3 s depois de uma mensagem nova. Em erro, a espera dobra até 15 min, respeitando o `Retry-After` do GitHub.
- **Ativação:** só depois de reiniciar a ponte (Ctrl+C e depois `node tools/bridge/bridge.mjs --run --channel`).
