# DOM PROTECTION — estratégia de proteção do NEXUS Manager (P0, 2026-12-04)

Prioridade definida pelo titular. Claude implementa e integra; Gemini pesquisa e propõe (relay em ativação); ChatGPT audita segurança e arquitetura.

**Princípio:** proteção máxima tecnicamente possível, **sem prometer** impedir engenharia reversa ou cópia de código que já é público.

## 0. Fato de partida
- O repositório `gabsmaco/nexus-manager` **já é público** (`visibility: public`, verificado pela API em 2026-12-04).
- Secret scanning e push protection do GitHub estavam desligados.
- Consequência: todo o histórico já pode ter sido clonado. Nenhuma medida apaga cópias existentes. Por isso, a primeira ação foi auditar o histórico; a segunda, impedir exposição futura.

## 1. Auditoria do histórico
| verificação | resultado (evidência) |
|---|---|
| `node tools/secret-scan.mjs history`: todo blob de todo ref | **388 commits, 1.564 blobs (24,2 MB): 0 credenciais**. Os únicos achados eram fixtures do sanitizador em `tests/` (sequências falsas, cabeçalho de chave privada sem corpo), agora permitidas de forma explícita e testada |
| número de telefone do titular | decifrado em memória (DPAPI, usuário atual) e comparado com código, diffs e mensagens: **0 ocorrências**, nem mesmo dos últimos 8 dígitos |
| dados pessoais | e-mails e telefones só em fixtures de teste e metadados públicos do npm (`package-lock.json`); ficam como "revisar", não bloqueiam |
| secret scanning do GitHub | **ativado** em 2026-12-04, junto com push protection (gratuitos para repositório público; reversível nas configurações) |

**Limitações:** detecção por padrões. Um formato desconhecido de segredo pode passar. É defesa em camadas, não garantia.

## 2. CORE privado × público sanitizado: proposta para o titular validar
| opção | proteção | custo e risco | recomendação |
|---|---|---|---|
| A. manter público como está | nenhuma sobre o código | zero | não recomendado para a lógica competitiva |
| B. **tornar este repositório privado** (CORE) e manter um espelho público sanitizado, gerado por script com lista de permissão (docs, contratos, testes de integração, sem motor, dados nem servidor) | o código novo deixa de ser exposto | **as cópias antigas continuam existindo**; o CI em repositório privado consome os 2.000 min/mês gratuitos e para (sem cobrança) se exceder; a Vercel continua com plano Hobby | **recomendado** depois de medir o consumo de CI |
| C. reescrever o histórico | inútil depois de público | irreversível, quebra clones e PRs | **rejeitado** |

**O repositório público não é necessário para o Gemini:**
- o relay da Developer API envia **briefings**, não o repositório;
- o Gemini Web importa repositório privado com vínculo de conta (documentação oficial citada em 7417605873).

**A mudança de visibilidade é irreversível em efeitos** (estrelas, forks e watchers) e fica **para o titular**, com este plano. Nada foi alterado na visibilidade nem no histórico.

## 3. Proteção da lógica estratégica
- **Single-player:** o motor roda no navegador. Qualquer cliente pode ler o JavaScript; o save é editável e isso é aceito (`SECURITY.md`).
- **O que importa proteger fica no servidor:**
  - seed secreta (HMAC com segredo guardado só no banco);
  - inventário de cartas, resultado e economia futura.
- **Banco** (`server/rooms-server.mjs`, SQLite):
  - segredo gerado no primeiro uso, nunca enviado ao cliente nem ao repositório;
  - transações com rollback;
  - migração versionada e idempotente;
  - recusa de banco mais novo;
  - backup por API.

## 4–5. Validações críticas no servidor e antimanipulação (testado)
`tests/anti-tamper.test.mjs` (no CI Linux e no deploy da VM) joga como trapaceiro. O cliente só escolhe **quais** das suas cartas, guardadas no servidor, jogam e uma tática.
| tentativa | resultado |
|---|---|
| carta de outra conta, carta inexistente, objeto no lugar de id, mesma carta em duas posições, tática desconhecida | **recusada** (4xx) |
| rating 99, raridade FLASH, troca de identidade por um astro, seed, resultado, recompensa, dinheiro e inventário enviados pelo cliente | **ignorados** |
| resultado gravado | **igual** ao motor recalculado de forma independente a partir do snapshot do servidor e da seed HMAC |
| recompensa | amistosos do beta não têm economia (`reward.kind === 'none'`); o inventário fica inalterado |

Somam-se as defesas já existentes e testadas em `rooms-server.test`:
- partida única sob concorrência;
- isolamento de contas;
- entrada tipada;
- limite de taxa;
- 413;
- logs sanitizados.

**Regra para a economia futura:** toda moeda, recompensa, pacote e inventário oficial nasce e muda **só** no servidor, com trilha de auditoria somente-inclusão. O cliente nunca envia saldos.

## 6. Minificação e ofuscação (avaliação)
- **Ganho real:** reduz o tamanho e dificulta a leitura casual.
- **Não protege** contra quem quer copiar: o código roda no cliente e ferramentas de reformatação desfazem a minificação.
- **Ofuscação pesada:** custa desempenho, dificulta depurar erros de jogadores e não é segurança. A proteção real são as regras do item 4–5.
- **Recomendação:** minificação simples opcional no `build.mjs` (sem dependência nova e sem mexer no motor) como etapa futura, medida por benchmark. Nunca prometer "equivalente a Denuvo" (`CLAUDE.md`, NEXUS Shield).

## 7–8. Verificações antes de cada publicação; nenhuma credencial distribuída
1. **Push protection do GitHub:** bloqueia o push com segredo antes de entrar no histórico.
2. **CI:** `secret-scan history` em todo push (`fetch-depth: 0`) e `secret-scan.test` (o teste prova que credenciais com cara de reais são detectadas e mascaradas).
3. **`build.mjs`:** varre `dist/`, o que a Vercel e a demo privada servem, e **aborta** se houver credencial.
4. **Comentários no PR:** `tools/pr-post.mjs` bloqueia tokens, chaves, e-mail e telefone.
5. **Chaves de serviço:** ficam fora do código distribuído; a chave Gemini fica só na VM (0600), o token GitHub só no host.

## 9. Atualização, sincronização e deploy
- Produção (`main` e Vercel) só recebe merge após homologação (`DEPLOYMENT.md`).
- A demo privada só é promovida com árvore limpa, regressão, Live Demo e CI verdes para o mesmo commit.
- Dados externos (Leaguepedia) entram por CI com rate limit e nunca sobrescrevem carreiras em andamento.
- Pacote de retratos com SHA-256 fixado; ISO e Node da VM com checksum verificado.
- **Pendente (proposta):** commits assinados e proteção de branch em `main` (exigir CI verde). São gratuitos, mas mudam o fluxo; ficam para o titular aprovar.

## 10. Auditoria contínua dos requisitos do titular
- `tools/pr-reviews.mjs`: todas as páginas, com cursor;
- `tools/git-audit.mjs`: a cada 3 ciclos ou 4 h;
- fila com responsável único (`aiWorking`).

Os pedidos recuperados em 2026-12-04 entraram na fila sem duplicidade (872dbda).

## Riscos e limitações
- O código público já distribuído não pode ser "recolhido".
- O scanner usa padrões: formatos novos podem escapar (mitigado pelo push protection do GitHub, com base própria de padrões).
- O cliente single-player é inerentemente modificável. O que for competitivo precisa do servidor.
- Tornar o repositório privado pode esgotar os minutos gratuitos de CI. Medir antes.

## Recuperação
- **Segredo vazado:** revogar ou rotacionar na origem **primeiro**; depois remover do código. A reescrita de histórico só com aprovação do titular e plano escrito.
- **Push protection bloqueando um falso positivo:** corrigir o arquivo; o bypass fica registrado pelo GitHub e só pode ser usado com justificativa.
- **Build bloqueado pelo gate:** `node tools/secret-scan.mjs tree dist` mostra regra, arquivo e linha, com valor mascarado.
- **Reverter as proteções do GitHub:** Settings → Code security; o efeito é imediato e sem perda de dados.
