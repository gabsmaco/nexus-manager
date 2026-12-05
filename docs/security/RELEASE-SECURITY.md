# RELEASE-SECURITY: gate de lançamento público

Pedido do responsável em 2026-12-02 (CHATGPT-REVIEW 7360717918). **Nenhuma divulgação, publicação pública, landing, beta aberto ou merge na main antes de este gate estar cumprido**, na versão de navegador e no PC instalável.

O Denuvo serve como referência de resistência, não como promessa. **Não prometemos equivalência, inviolabilidade nem imunidade a ferramentas de IA.** O custo adicional continua zero.

Este documento traz o modelo de ameaças e a arquitetura-alvo, antes de qualquer implementação. Nada aqui está implementado ainda.

## 1. Estado atual (fato)
- **Distribuição:** site estático (Vercel) sem backend nem login. Todo o estado fica em `localStorage`/IndexedDB do navegador.
- **Consequência:** tudo é modificável pelo usuário. Isso é aceitável para a carreira offline, que é **sandbox por definição**.
- **Limite atual:** não há modo competitivo, ranking, inventário oficial nem economia compartilhada. Enquanto não houver backend, nada disso pode existir.

## 2. Ativos a proteger
| Ativo | Por quê | Onde deve viver |
|---|---|---|
| Contas e sessões | identidade e acesso | provedor OAuth + servidor |
| Ranking, resultados oficiais e temporadas competitivas | justiça entre jogadores | servidor (autoritativo) |
| Inventário UT oficial, moedas oficiais e mercado entre jogadores | evitar duplicação e fraude | servidor, com transações atômicas |
| Lógica competitiva sensível (seeds, validação) | evitar previsão e manipulação | servidor |
| Segredos (chaves OAuth, tokens administrativos) | comprometimento total | só servidor, nunca no cliente |
| Dados pessoais (e-mail, ID do provedor) | LGPD | servidor, minimizados |
| Código e ativos próprios | propriedade intelectual | servidor para a parte privada; cliente só com o necessário |

## 3. Ameaças (STRIDE resumido)
- **Falsificação de identidade:** sequestro de sessão, uso de token roubado ou login forjado.
- **Adulteração:**
  - de save, moedas, resultados e relógio;
  - de comandos enviados ao servidor;
  - de atualização do executável.
- **Repúdio:** contestar uma transação sem que exista trilha de auditoria.
- **Vazamento de informação:**
  - autorização horizontal (ver ou mudar dados de outro usuário) e vertical (agir como admin);
  - source maps ou segredos publicados;
  - dados pessoais em logs.
- **Negação de serviço:** abuso de API, repetição em massa, exaustão de cotas gratuitas.
- **Elevação de privilégio:** painel administrativo sem MFA, IPC permissivo no desktop.
- **Específicas de jogo:** replay de requisição, duplicação de item por concorrência, automação de partidas, exploração de RNG previsível.

## 4. Arquitetura-alvo
1. **Autenticação** por provedores oficiais: Google primeiro. X depende de disponibilidade e custo reais; a alternativa é e-mail com link mágico ou senha forte. Requisitos:
   - sessões revogáveis e de curta duração, renovadas pelo servidor;
   - autorização por recurso e por usuário em toda rota;
   - MFA obrigatório para administradores;
   - nenhum token privilegiado no cliente.
2. **Backend autoritativo** para tudo que é oficial: multiplayer, rankings, mercado e inventário UT oficial.
   - Seed, estado e resultado são calculados ou validados no servidor; o cliente envia **intenções**, não resultados.
   - Transações idempotentes (chave de idempotência) e atômicas.
   - Limites de requisição por usuário e IP.
   - Detecção de replay (nonce/timestamp do servidor) e de duplicação.
   - Trilha de auditoria imutável e análise de abuso.
   - Nunca confiar em `localStorage`, IndexedDB, relógio do cliente ou valores enviados pelo cliente.
3. **Separação de modos:** carreira offline/sandbox e saves locais ficam **isolados** da economia e da competição oficiais. Progresso local não confiável **jamais** é importado para ranking ou inventário oficial.
4. **Desktop:** Tauri 2 ou equivalente leve.
   - Permissões mínimas, CSP restritiva e IPC isolado com lista de comandos permitidos.
   - Atualizações assinadas e manifesto verificado quando houver forma gratuita viável.
   - Revisão e fixação de dependências.
   - **Sem driver de kernel, sem vigilância invasiva e sem punição por mera presença de DevTools ou IA.**
5. **Propriedade intelectual:**
   - lógica competitiva sensível e dados privados ficam no servidor;
   - o cliente recebe só o necessário;
   - sem source maps de produção contendo código privado;
   - minificação é uma camada limitada.
   - **Não prometemos impedir engenharia reversa nem bloquear captura de assets públicos.**
6. **Testes negativos obrigatórios antes da liberação:**
   - autorização horizontal e vertical;
   - manipulação de save e de moedas;
   - duplicação por concorrência e adulteração de resultado;
   - replay e abuso de API;
   - integridade de atualização, recuperação e rollback.

   Revisão independente com evidências. O escopo autorizado é **apenas o DOM**: nenhum teste em terceiros.
7. **Operação:**
   - monitoramento proporcional;
   - política de privacidade (LGPD: base legal, minimização, retenção, exclusão a pedido);
   - política de uso com recurso contra sanções;
   - sem coleta excessiva.

## 5. Custo zero: a verificar antes de implementar
- **Pendente:** cotas reais dos planos gratuitos de hospedagem de backend e banco, do OAuth Google e X e de assinatura de código do desktop. Até lá, nenhum compromisso com serviço.
- **Bloqueio:** se algo essencial só existir pago, o gate fica bloqueado e o responsável decide. Nada é contratado sem a aprovação dele.

## 6. Critérios de aceite do gate
- [ ] Login funcionando (Google, mais alternativa) com sessões revogáveis, nas versões de navegador e desktop.
- [ ] Toda operação oficial validada no servidor, com testes negativos passando e evidências arquivadas.
- [ ] Modos offline e oficial separados, com teste que prova a não importação de progresso local.
- [ ] Desktop com CSP, IPC mínimo e atualização íntegra.
- [ ] Nenhum segredo nem source map privado no cliente (verificação automática no build).
- [ ] Revisão independente registrada.
- [ ] Políticas de privacidade e uso publicadas.
- [ ] Aprovação explícita do responsável.
