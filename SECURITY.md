# Segurança

## Estado atual (honesto)
- O jogo é um site estático; o save da carreira fica no navegador do jogador (`localStorage`, espelho em IndexedDB e camada reforçada). **Saves de versão antiga são descartados** com aviso (`save-version.js`, `save-reset.js`); save adulterado da versão atual é saneado e guardado em `-backup-invalido`.
- **Há uma camada online opcional** (atualizado em 2026-12-10): login pelo Firebase (Google), apelidos, aceite dos termos, logs privados e Salas. Regras do Firestore em `firebase/firestore.rules`: apelido só por consulta direta (sem listar), uma conta por apelido, ligação conta-apelido verificada no servidor das regras; `admins/<uid>` é criado à mão no console; lista de ocultação `config/takedown` é pública só com tipo, id e data, e o motivo e a auditoria ficam em `config/takedown-private` (só o titular). **As regras só valem depois que o titular as publica no console do Firebase**, e foram testadas só por leitura do texto (sem emulador).
- Servidor das Salas (`server/rooms-server.mjs`): confere `Host` (421) e `Origin` em métodos que não são GET (403), exige JSON (415) e envia cabeçalhos de segurança. Não é a barreira de nenhum modo competitivo.
- CI com ações fixadas por hash e `tools/secret-scan.mjs` no build; o `dist` publicado é varrido (0 bloqueantes em 2026-12-10).
- Previsões de vitória e notas são simuladas; a previsão não é calibrada e é rotulada como estimativa grosseira.
- **O jogador pode editar o próprio save**, inclusive dinheiro e notas. Em modo single-player isso é aceitável. **Nenhum modo competitivo, ranking ou economia compartilhada pode ser lançado sobre este modelo.**
- As migrações de save validam tipo e faixa dos campos (`migrateCareer`, `migrateGrowth`) e descartam valores corrompidos em vez de confiar neles.
- A interface escapa texto com `h()` antes de inserir HTML. Todo template novo deve usar `h()` em qualquer valor vindo de dados ou do save.
- `build.mjs` só publica imagens com assinatura real de WEBP/PNG/JPEG, até 5 MB, e o pacote de retratos com SHA-256 fixado.
- Importação do acervo tático: só JSON, com validação de tipos e limites; nenhum código importado é executado.

## Como relatar uma vulnerabilidade
Não abra issue pública. Use o [aviso privado de segurança do GitHub](https://github.com/gabsmaco/nexus-manager/security/advisories/new) e descreva o impacto e como reproduzir. Resposta-alvo: 7 dias.

## Requisitos para quando houver contas e servidor
1. **Autenticação:** provedor gerenciado (Supabase Auth ou similar) com e-mail e login social; nunca guardar senha própria. Sessões com expiração e rotação.
2. **Servidor autoritativo:** o cliente envia ações (escalar, contratar, jogar); o servidor roda o mesmo motor determinístico, com semente gerada no servidor, e grava o resultado. Operações econômicas e competitivas nunca são aceitas como resultado vindo do navegador.
3. **Controle de acesso:** RLS no Postgres (cada usuário só lê/escreve os próprios saves); papéis administrativos (`admin`, `dev`, `moderador`, `suporte`) com permissões mínimas, e suporte vê dados de diagnóstico, não dados pessoais.
4. **Rate limiting** por usuário e por IP nas rotas de ação e login.
5. **Auditoria:** toda ação administrativa gravada (quem, quando, o quê, antes/depois), somente inclusão.
6. **Logs estruturados** (JSON) sem dados pessoais; IDs pseudonimizados.
7. **Segredos** só em variáveis de ambiente da plataforma; `.env*` já está no `.gitignore`.
8. **Dependências:** Dependabot e `npm audit` no CI quando houver `package.json`.

## Privacidade e LGPD
- Com a camada online ligada há tratamento de dados pessoais mínimos (conta Google, apelido, aceite dos termos e logs privados com retenção de 30 dias). Política em `privacidade.html`; a conta pode ser apagada pelo próprio jogador. Sem a camada online (modo local) nada sai do navegador.
- Com contas: base legal (execução de contrato), coleta mínima (e-mail, apelido), política de privacidade publicada, exportação e exclusão de conta pelo próprio usuário, diagnóstico de suporte só com consentimento explícito por envio.
- Dados de jogadores profissionais vêm de fonte pública (Leaguepedia, CC BY-SA) e se limitam a dados esportivos. Não publicar eventos pessoais inventados sobre pessoas reais.
