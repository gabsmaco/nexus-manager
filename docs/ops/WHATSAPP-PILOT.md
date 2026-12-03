# Piloto WhatsApp (opção A, não oficial): instruções locais

## Roteiro curto para o titular (03/12)
Estado em 2026-12-03:
- dependências **já instaladas** pelo lockfile (`npm ci --ignore-scripts --omit=optional`), com `npm audit` mostrando 0 vulnerabilidades;
- **nada foi executado nem pareado**.

0. **Antivírus:** o **Microsoft Defender está desligado** neste PC. É o único antivírus registrado, com a proteção em tempo real desativada, e a verificação falhou. Não mexi nisso. Antes de rodar a ponte:
   1. abra Segurança do Windows → Proteção contra vírus e ameaças e ative a proteção em tempo real;
   2. clique com o botão direito na pasta `tools\bridge` → "Verificar com o Microsoft Defender".
1. Crie `.cache\bridge.env` com `OWNER=+55DDDNÚMERO`. Não envie o número por chat.
2. `node tools/bridge/bridge.mjs --selftest`: confere as versões e a API do Baileys, gera um QR de teste e testa a fila, **sem conectar**.
3. `node tools/bridge/bridge.mjs --run`, depois abra `.cache\bridge-qr.png` e escaneie em WhatsApp → Aparelhos conectados → Conectar um aparelho.
4. No chat "Mensagem para você": `@claude teste do piloto`. Em outro terminal:
   - `node tools/bridge/bridge.mjs --list`;
   - `node tools/bridge/bridge.mjs --reply <id> "recebido"`.
5. **Reinício:** Ctrl+C, depois `--run` de novo. A sessão fica em `.cache\bridge-auth` e reconecta sem QR.
6. **Emergência:** `--kill` para tudo; `--revoke` e a remoção do aparelho no celular encerram a sessão.

**Limites atuais:**
- o ChatGPT **ainda não responde** pelo WhatsApp: o canal depende da issue privada dedicada, que aguarda sua autorização;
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
| Allowlist | um único número: o seu, em `.cache/bridge.env` (ignorado pelo Git). Se a conta pareada não for a sua, a sessão é apagada |
| Validação | só texto; até 2.000 caracteres; caracteres invisíveis e de direção removidos |
| Anexos e links | anexos e mídia recusados; links para executáveis (`.exe`, `.ps1`, `.apk`, `.bat`, `.js` etc.) recusados |
| Limite | 6 mensagens por minuto e 60 por dia |
| Fila | ID único (duplicatas ignoradas), lease atômico com expiração, 3 tentativas de envio, retenção de 30 dias |
| Kill switch | `node tools/bridge/bridge.mjs --kill` para a ponte em até 5 s e bloqueia novas execuções; `--unkill` libera |
| Revogação | `--revoke` apaga a sessão local. Depois, no celular: WhatsApp → Aparelhos conectados → remover "DOM Bridge" |
| Logs | só horário, ID e estado; o número aparece mascarado (`+55•••00`) |
| Segurança do PC | o Microsoft Defender continua ativo; nenhuma porta é aberta; nenhum driver ou antivírus extra |

**Dependências:** fixadas em versões exatas em `tools/bridge/package.json`, com `package-lock.json` (143 pacotes).
- **Baileys 6.7.24:** a GHSA-qvv5-jq5g-4cgg (crítica, CVE-2026-48063) afeta versões < 6.7.22.
- **`npm audit`:** 0 vulnerabilidades em 2026-12-03.
- **Licenças:** `libsignal` é GPL-3.0. O uso aqui é local e não distribuído, e nada disso entra no jogo nem no build.

## Pareamento (feito por você, no PC)
1. **Configurar o número**, sem enviá-lo por chat nem pelo GitHub. Crie `.cache/bridge.env` com uma linha:
   ```
   OWNER=+55DDDNÚMERO
   ```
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
