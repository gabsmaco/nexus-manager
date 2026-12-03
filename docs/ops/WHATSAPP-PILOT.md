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

**Canal privado (issue #2), ciclo 62:** com `--run --channel`, o processo pai sincroniza a fila com a issue #2 a cada 2 min.
- **Envio:** posta cada pedido novo como `[DOM-BRIDGE v1] tipo=pedido`, com qualquer sequência parecida com telefone trocada por `[número removido]`.
- **Respostas:** lê `ack` e `resposta` só de autores OWNER, MEMBER ou COLLABORATOR, e a ponte as entrega no seu chat.
- **Prioridade:** o ChatGPT responde primeiro; o Claude só depois de 65 min ou com `@claude`. Uma resposta sem `ack` prévio assume o pedido.
- **Credencial:** o token vem do `git credential fill` a cada passada e fica só na memória.
- **Limite:** o ChatGPT e o Claude escrevem pela mesma conta do GitHub, então o campo `autor=` é declarado, não autenticado.
- **Avulso:** `GH_TOKEN=… node tools/bridge/channel-sync.mjs --dry` mostra o que seria feito, sem postar.

**Próximo teste (titular), num terminal comum, sem "Executar como administrador":**
1. `node tools/bridge/bridge.mjs --run --channel`.
2. Se aparecer o QR, escaneie e envie `@claude teste do piloto`.
3. Se não aparecer, pare com Ctrl+C e cole no PR só a saída de `node tools/bridge/bridge.mjs --status`, que é sanitizada.

## Roteiro curto para o titular (03/12)
Estado em 2026-12-03:
- dependências **já instaladas** pelo lockfile (`npm ci --ignore-scripts --omit=optional`), com `npm audit` mostrando 0 vulnerabilidades;
- **nada foi executado nem pareado**.

**Estado do pareamento: bloqueado.** O Defender está desligado e, por instrução do titular (7366201949), continua assim: nada foi ativado, desativado ou excluído. O autoteste do Baileys foi negado pelo sistema de permissões e não foi executado. Os passos abaixo valem quando o bloqueio for resolvido.

1. `node tools/bridge/bridge.mjs --set-owner`: digite o número; ele **não aparece na tela** e fica cifrado com DPAPI em `.cache\bridge-owner.dpapi`, com acesso só do seu usuário. Se você já criou `.cache\bridge.env`, use `--migrate-owner`.
2. `node tools/bridge/bridge.mjs --selftest`: confere as versões e a API do Baileys, gera um QR de teste e testa a fila, **sem conectar**.
3. `node tools/bridge/bridge.mjs --run`: a ponte roda num **processo isolado** pelo Permission Model do Node. Ela lê só `tools\bridge` e `.cache`, escreve só em `.cache`, e não pode abrir outros programas nem workers. Abra `.cache\bridge-qr.png` e escaneie em WhatsApp → Aparelhos conectados → Conectar um aparelho.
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
