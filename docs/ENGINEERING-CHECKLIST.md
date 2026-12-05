# Checklist permanente de aceite: Dev e DBA

Definido pelo responsável via CHATGPT-REVIEW 7362894710 (2026-12-02). Vale para todo commit, inclusive no V5. Cada item é aplicado conforme a tecnologia atual: site estático com saves em IndexedDB/localStorage. Não existe banco oficial nem homologação de segurança. Nada aqui afirma o contrário.

## Dev
- [ ] Responsabilidades separadas:
  - motor e lógica em módulos que embrulham `window.NexusEngine`;
  - dados em `*-data.js` / `*-base.js`;
  - interface em `ui-*.js` e `*.css`.
- [ ] Sem duplicação nem dependência de runtime nova. Dependências de teste ficam opcionais (`playwright-core --no-save`), com licença verificada.
- [ ] Validação de entrada em toda função pública (tipos, faixas, IDs existentes). Erros retornam mensagem e não lançam exceção para a interface.
- [ ] Determinismo: sem `Math.random` na lógica; usar hash do estado ou `rng`.
- [ ] Testes:
  - unitário/integrado em `tests/*.test.mjs`, registrado no CI;
  - E2E com um passo na Live Demo;
  - `node --check` no CI para arquivos novos.
- [ ] Commits pequenos, rastreáveis, com testes que realmente rodaram.
- [ ] Sem segredos no repositório, em logs, em capturas ou em comentários do PR. Tokens só por `git credential fill`.
- [ ] Acessibilidade: foco visível, `aria-label` em controles só com ícone, movimento reduzido, contraste.
- [ ] Observabilidade sem dados sensíveis: relatórios da Live Demo e benchmarks não registram dados pessoais.
- [ ] `main` intocada; rollback por commit, e no V5 também por flag (`dom-campus-v4`).

## DBA (saves locais hoje; SQLite/PostgreSQL no futuro)
- [ ] Chaves estáveis: IDs de jogadores, equipes, staff e cartas nunca mudam. Pessoa real tem ID único, sem duplicar entre jogador e staff (`person`).
- [ ] Unicidade e integridade:
  - nenhum clube repetido em temporada;
  - nenhum membro repetido na comissão;
  - nenhum contrato apontando para jogador inexistente.
- [ ] Schema versionado (`version` em cada bloco do save). Migrações incrementais e idempotentes, testadas com save antigo, campo ausente e campo corrompido.
- [ ] Operações atômicas: transferência, contrato, finanças e inventário validam tudo antes de mudar o estado. Uma falha intermediária não deixa estado parcial.
- [ ] Backup verificável: exportar e restaurar save, testado na Live Demo (passo "Armazenamento"). Quota do navegador tratada com mensagem clara.
- [ ] Minimização de dados (LGPD):
  - nada de dado privado de pessoa real;
  - dados públicos com fonte e data;
  - a separação entre fato real, rumor e ficção do save fica visível.
- [ ] Desempenho de dados:
  - históricos paginados e caches limitados;
  - sem varredura repetida do catálogo inteiro dentro de laços;
  - medir antes de otimizar (`tests/bench`).
- [ ] Nunca apagar, migrar ou resetar dados reais ou saves sem autorização, backup e validação. Não mascarar falhas.
- [ ] **Futuro, sem provisionar nada agora:**
  - SQLite com FK ativadas e migrações;
  - PostgreSQL com roles e grants, constraints, transações, índices justificados por `EXPLAIN`, backup e restore com RPO/RTO definidos;
  - o offline nunca é fonte confiável do competitivo oficial (ver `docs/security/RELEASE-SECURITY.md`).

## Métricas: limites declarados
- `heapMB` do `ui-perf` é o heap JS da página, não o RSS total do navegador.
- `usableMs` é medido na mesma máquina e com o mesmo cenário. Compare só V4 × V5 da mesma execução de benchmark.
- FPS em headless depende do monitor virtual. Serve só como indício, não como garantia.
