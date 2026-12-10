# Salas online no Firebase que já existe (dom-manager-40aa0) — viabilidade (MSG-133 item 5; 10/12)
Só leitura do repositório; nada implementado, nada publicado, nenhum cadastro novo. O que afirmo sobre cotas do plano gratuito vem do que conheço do plano Spark e **precisa ser conferido no console do Firebase antes de depender**.

## O que já existe
- Firestore em uso: `nicknames`, `users`, `admins`, `logs` (regras em `firebase/firestore.rules`), login Google ativo (`nexus-auth.js`). Não há servidor próprio nem túnel nesse caminho.
- Salas hoje: servidor autoritativo Node (`server/rooms-server.mjs`) que roda a partida UMA vez com semente secreta; o navegador só repassa (`rooms-http.js`). Em produção a API é `null`; no beta só funciona com túnel no PC. Por isso "Salas online" não existe para o público.

## Veredito
**Viável SÓ para amistoso sem recompensa, e com UM passo do Gabriel.** Não é viável para nada competitivo ou com prêmio.
- **Sem Cloud Functions** (exigem plano Blaze, que pede cartão: seria cadastro dele). Então não existe servidor que simule a partida.
- **Como fica a partida:** a simulação é determinística (testes de determinismo) e roda nos dois navegadores a partir da mesma semente. Semente justa por *commit-reveal*: cada jogador grava o hash do seu número, depois revela; semente = combinação dos dois. Os dois enviam o resultado; se divergirem, a sala marca "resultado divergente" e não conta.
- **Fraqueza que não some:** sem servidor, ninguém confere se as cartas/elenco de um lado são legítimos (o save é local). Em amistoso sem recompensa isso só afeta o divertimento; **o NEXUS Shield (server-authoritative) continua valendo para qualquer modo oficial**, que fica para quando houver servidor. A tela deve dizer isso com clareza.
- **Risco técnico:** a mesma semente precisa dar o MESMO resultado em Chrome, Edge e Firefox/Safari (matemática de ponto flutuante). Só é seguro depois de um teste cruzado de navegadores; sem ele, o resultado divergente acima é a rede de proteção.

## Modelo de dados proposto (Firestore)
`rooms/{code}` com: `host`, `guest`, `visibility`, `state` (`open → full → ready → done`), `snapshots{host,guest}` (elenco travado, tamanho limitado), `commit{host,guest}`, `reveal{host,guest}`, `result{host,guest}`, `expiresAt`. Regras: só usuário logado; criar só com `host == auth.uid`; cada lado escreve só o próprio campo; transição de estado só na ordem; documentos com tamanho máximo e lista de chaves permitidas; expiração por `expiresAt` (sem TTL pago: limpeza local, como o `logs-cleanup`).

## Custo, limites e abuso
- Spark (conferir no console): cerca de 1 GiB armazenado, 50 mil leituras e 20 mil escritas por dia. Cada atualização de sala empurra leituras aos dois ouvintes; uma partida usa poucas dezenas de operações. Estimativa: milhares de partidas/dia cabem, mas um laço de abuso estoura a cota e derruba **todo o login do jogo**, porque o projeto é o mesmo.
- Abuso: qualquer conta Google logada poderia criar salas em massa. Mitigação nas regras: o id da sala amarrado ao uid (uma sala aberta por conta), tamanho e chaves limitados. **Limite de taxa real não existe nas regras.** O reforço certo é o App Check, que pede registrar uma chave reCAPTCHA no console: é o segundo passo possível do Gabriel.
- Recomendação: usar um projeto Firebase separado para as Salas seria mais seguro, mas é cadastro novo dele. Dentro do mesmo projeto, manter cotas sob alarme e a lista de "ligar/desligar Salas" (flag) no cliente.

## O que falta para implementar
1. **Passo único do Gabriel:** colar as novas regras (arquivo que eu preparo) no console do Firebase e publicar, como já foi feito para `nicknames`. Sem isso nada de sala funciona. (Se houver credencial de serviço local, como a do `logs-cleanup`, eu não a uso nem leio sem ordem.)
2. Transporte novo `rooms-firebase.js` (mesma interface do `rooms-http.js`, para a tela de Salas não mudar), commit-reveal e teste cruzado de determinismo.
3. Teste de 2 contas e 2 navegadores: contas Google reais não dá para automatizar; automatizo com o emulador do Firestore (baixa `firebase-tools` e exige Java: precisa da sua aprovação) e deixo o teste com contas reais para o Gabriel fazer uma vez.
4. Chat e convites (MSG-127) só depois, com moderação e denúncia; não entram nesta etapa.
