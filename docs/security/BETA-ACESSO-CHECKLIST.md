# BETA: lista de verificação antes de qualquer convidado externo

Decisão do titular de 2026-12-06 (registro 7452903207): piloto privado com amigos, condicionado à segurança e aos direitos de uso. Esta lista **não ativa nada**: nenhum túnel nem acesso externo até todos os itens estarem marcados.

## Conferido no código em 2026-12-07 (`server/rooms-server.mjs`)
- [x] Escuta em `127.0.0.1` por padrão.
- [x] Convite individual: um código aleatório de 10 caracteres por convidado; só o hash é guardado.
- [x] Revogação encerra o convite e as sessões na mesma transação (`--revoke <apelido>`).
- [x] Sessão de 12 h; corpo de requisição limitado a 16 KB; 120 requisições por minuto por conta.
- [x] Tentativas de login limitadas (10 por minuto por endereço).

## Falta corrigir antes de expor
- [x] **Limite de login atrás de túnel:** com `NEXUS_PROXY_IP_HEADER=CF-Connecting-IP`, o limite passa a ser por convidado (testado em `tests/rooms-exposure.test.mjs`). **Ainda não conferido com um túnel real.**
- [x] **Validade do convite:** convites novos vencem em 30 dias; os criados antes valem até serem revogados.
- [ ] **Rota `/api/test/starter`:** fica ativa no modo convite. Decidir se o piloto a usa e renomear ou restringir.

## Falta verificar
- [ ] Só os arquivos do jogo são servidos (sem banco, logs, `.cache`, monitor ou repositório), testado por fora.
- [ ] Teste externo controlado com um convite de teste: entrar, jogar, revogar, confirmar a recusa.
- [ ] Desligamento: um comando derruba o acesso, conferido por fora.
- [ ] Backup do banco antes do piloto e restauração ensaiada.

## Direitos (decisão do titular, não técnica)
- [ ] O que o convidado vê: versão com imagens só com os direitos aplicáveis resolvidos; caso contrário, a build `--pi-neutro`.
- [ ] Gate `docs/security/RELEASE-SECURITY.md` avaliado para um piloto fechado.
