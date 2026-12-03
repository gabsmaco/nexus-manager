# DOM Development Monitor

Pedido em CHATGPT-REVIEW 7365444248. É um painel **somente leitura** do ciclo de desenvolvimento, separado do jogo. Não entra no build da Vercel nem em `dist/`.

## Usar no PC (padrão, sem aprovação adicional)
```sh
node tools/monitor/server.mjs            # http://127.0.0.1:8787/
```
1. No primeiro uso, o servidor cria `.cache/monitor-token` (ignorado pelo Git).
2. Abra `http://127.0.0.1:8787/#t=<token>` uma vez. A página guarda o token na sessão e o remove da URL.
3. Sem token, ou com token errado, a API responde 401.

## O que mostra
- **Ciclo:** estado, tarefa e próximas tarefas, lidos de `.cache/heartbeat.json`. Atualizado por `node tools/heartbeat.mjs <estado> "<tarefa>" [ciclo] ["a|b"]`.
- **Testes:** resultado e tempos de `tools/regress.mjs`, e o resultado da última Live Demo.
- **Máquina:** CPU, RAM disponível com o piso de 1 GB, paginação e disco.
- **Repositório:** branch, HEAD e últimos commits.
- **Cotas e contexto:** sempre "indisponível", porque não tenho acesso a esses números. Nunca são estimados.
- **Dados antigos:** cada bloco marca "atual", "antigo" ou "sem dado".
  - heartbeat antigo depois de 30 min;
  - testes antigos depois de 24 h.
- **Sem conexão:** a página mostra a última leitura com um aviso.
- **Atualização:** a cada 30 s, pausada com a aba oculta.

## Garantias
- **Rede:** escuta só em 127.0.0.1.
- **Leitura:** só GET; outros métodos recebem 405. Sem execução de comandos e sem servir arquivos do disco.
- **Dados:** saída sanitizada, sem tokens, e-mails ou telefones, e com textos curtos. Sem dependências externas.
- **Cabeçalhos:** CSP, `no-store`, `X-Frame-Options: DENY` e `no-referrer`.
- **Teste:** `tests/monitor.test.mjs` cobre 401 sem token, 405 em escrita, sanitização, estados de atualidade e tempo de resposta (108 ms medido).
- **Captura:** largura de iPhone (390 px) no Chromium, sem overflow nem erros. O Safari real **ainda não foi testado**.

## Abrir no iPhone: precisa de aprovação específica do titular
Nada abaixo foi feito. Cada passo depende de você.
1. **Recomendado:** [Tailscale](https://tailscale.com/) no PC e no iPhone, na mesma conta. Hoje há um plano pessoal gratuito; confirme a elegibilidade antes.
   - ACL restrita aos seus dois dispositivos.
   - HTTPS pelo recurso de certificados do próprio Tailscale (`tailscale serve`), que publica só dentro da sua rede privada.
   - Para escutar no IP da Tailscale: `NEXUS_MONITOR_HOST=<ip-tailscale> node tools/monitor/server.mjs`.
2. **Proibido:** port forwarding, exposição pública e publicação na Vercel.
3. **PWA:** no Safari, use "Compartilhar → Adicionar à Tela de Início" (manifest incluído).

## Ainda não feito (próximas etapas, se aprovadas)
- watchdog com estados e backoff;
- relatório por ciclo (tempos, gargalos, CPU, RAM e disco);
- rotação de logs;
- backup incremental com restauração testada.
