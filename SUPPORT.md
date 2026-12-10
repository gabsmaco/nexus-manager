# Suporte

## Hoje
Atualizado em 2026-12-10: existe uma camada online opcional (login, Salas, logs privados), mas ainda **não há sistema de chamados dentro do jogo**. Os canais são:
- **Contato do jogo:** `contato.html`, com quatro assuntos prontos: Feedback, Bug, Denúncia/Remoção e URGENTE. Pedido de remoção de foto, nome ou escudo: diga qual item e onde aparece; o titular oculta pelo painel de remoção e responde.
- **Save de versão antiga:** não abre mais (o jogo avisa e começa uma carreira nova); não há recuperação. Isso vale para toda atualização que mude partidas.
- **GitHub Issues** do repositório:
  - **Bug:** o que aconteceu, o que esperava, passos, navegador, versão (rodapé/menu lateral) e, se puder, o save exportado (Configurações → Exportar). O save não contém dados pessoais.
  - **Sugestão:** use o rótulo `sugestão`.
  - **Segurança:** nunca em issue pública; veja `SECURITY.md`.

### Classificação
| Severidade | Exemplo | Meta de resposta |
|---|---|---|
| S1 crítico | Jogo não abre, save perdido para todos | Mesmo dia; rollback |
| S2 alto | Partida ou temporada não avança | 2 dias |
| S3 médio | Número errado, tela quebrada no celular | Próximo ciclo |
| S4 baixo | Texto, ajuste visual | Backlog |

Rótulos: `bug`, `sugestão`, `save`, `motor`, `draft`, `interface`, `dados`, `S1`…`S4`.

## Procedimentos
**Investigar um erro:** reproduza com o save do usuário em `node build.mjs` + navegador; transforme em teste em `tests/`; corrija; registre no `CHECKPOINT.md`.
**Recuperar um save:** `DISASTER-RECOVERY.md` → "Save corrompido".
**Incidente em produção:** rollback (`DEPLOYMENT.md`), aviso fixado no README e na issue do incidente, causa e correção registradas.
**Correção emergencial:** fluxo de hotfix em `DEPLOYMENT.md`.

## Estrutura planejada (quando houver contas)
Prevista em `ARCHITECTURE.md` (app `admin/` separado). Requisitos:
- Abertura de chamado dentro do jogo, ligada à conta (ID pseudônimo), com envio **opcional** de diagnóstico (versão, navegador, save, últimos erros), sempre com consentimento.
- Fila com status (aberto, em análise, aguardando usuário, resolvido), histórico de atendimento e respostas.
- Papéis: `admin`, `dev`, `moderador`, `suporte`. Suporte vê diagnóstico e save, não e-mail nem dados de pagamento. Toda ação fica em auditoria.
- Base de conhecimento e perguntas frequentes geradas a partir de chamados resolvidos.
- Página de status e avisos de manutenção (inicialmente uma página estática + issue fixada).
- Notas de versão na interface, alimentadas pelo `CHANGELOG.md`.
- Canal de sugestões com votação.
