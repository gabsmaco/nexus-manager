# Arquitetura

## Hoje (v0.4.x)

Site estático, sem build de bundling e sem dependências. `build.mjs` só copia arquivos para `dist/`, valida imagens e extrai os retratos do pacote com hash fixado. Todo o estado do jogo vive no navegador: `localStorage` é o armazenamento primário, e `nexus-store.js` (NexusStore) mantém um espelho em IndexedDB, recuperação automática e até 5 backups (ver `ui-store.js`, `tests/store.test.mjs`). Preferências de exibição (menu recolhido, modo leve do campus) ficam em chaves locais separadas e não fazem parte do save.

Ordem de carga em `index.html`, e o papel de cada arquivo:

| Camada | Arquivos | Papel |
|---|---|---|
| Dados | `data.js` (demo), `real-base.js`, `real-players-0..6.js`, `data-switch.js` | Base demo (20 campeões) e base real (Leaguepedia, 1.655 jogadores, 173 campeões). `?demo=1` troca. |
| Mídia | `media-hosted.js` (gerado), `media-apply.js`, `photo-local.js`, `photo-review.json` | Retratos autorizados e fotos locais opcionais |
| Integração | `leaguepedia-data.js`, `leaguepedia-adapter.js`, `sync_leaguepedia.py` | Snapshot incremental, histórico por posição, proficiência |
| Modelo | `ratings.js`, `draft-planner.js` | Notas por posição e amostra; draft por busca em feixe |
| Motor | `engine.js` | Camadas empilhadas, cada uma embrulha a anterior: núcleo → motor de partida → carreira/economia → liga/playoffs → mercado de IA → guarda de capacidade Fearless |
| Conta e online | `nexus-auth.js`, `ui-login.js`, `nickname.js`, `rooms-http.js`, `ui-rooms.js`, `takedown.js`, `server/rooms-server.mjs`, `firebase/firestore.rules` | Login Firebase, apelidos, Salas, logs privados e lista de ocultação. Detalhe em `docs/dev/MAPA-DO-CODIGO.md` e `SECURITY.md` |
| Módulos de carreira | `career-growth.js` | Evolução por idade, potencial, reputação, patrocínios |
| Interface | `app.js`, `premium.js`, `ui-career.js`, `style.css`, `premium.css` | Renderização por template string; `premium.js` substitui telas; módulos registram telas em `window.NEXUS_VIEWS` |

### Contratos entre camadas
- `window.NexusEngine` (`E`) é a única API entre motor e interface. Cada camada guarda a função anterior (`const baseX=E.x`) e publica a nova.
- O estado `s` é um objeto JSON simples. Cada subsistema tem um bloco versionado (`s.career`, `s.season`, `s.growth`, `s.sponsors`) com migração idempotente.
- A aleatoriedade das partidas vem do parâmetro `rng`. Sem `rng`, `E.simulate` usa a semente da carreira (`E.matchRng`, guardada em `s.matchSeed` antes da partida e apagada depois; não usa `Math.random`). Evolução e patrocínio usam hash do estado (dia, time, jogador).
- Olhar o draft ou o lobby nunca grava no save: `E.vacancyMoves` calcula a contratação do adversário sem gravar; só `E.simulate` a grava (`E.coverVacancies`).
- A versão do save fica em `save-version.js`. Mudança que altera partidas sobe a versão; o save antigo é descartado (`save-reset.js`) com aviso, sem migração do formato antigo.

### Problemas conhecidos da arquitetura atual
- `engine.js` (60 KB) e `app.js` têm linhas muito longas e densas: difíceis de revisar. Divida um pedaço por vez, sempre com teste antes.
- A interface reconstrói o `innerHTML` inteiro a cada ação.
- Lógica econômica e competitiva roda só no cliente: qualquer usuário pode editar o próprio save. Aceitável enquanto o jogo é single-player local, mas **não** para ranking ou competição online.
- Não há separação de ambientes além de branch (preview) × `main` (produção).

## Destino (migração gradual)

Princípio: cada passo entrega valor, tem teste e não quebra saves. Nada de reescrita do zero.

```
packages/
  engine-core/      estado, RNG com semente, migrações de save
  match/            simulação de partida (hoje: camada 2 de engine.js)
  draft/            regras, Fearless, IA de draft (hoje: draft-planner.js + engine.js)
  career/           contratos, finanças, patrocínios, evolução, comissão, base
  competitions/     ligas, playoffs, formatos (suíço, dupla eliminação, internacionais)
  market/           transferências, empréstimos, IA de mercado
  data/             adaptadores Leaguepedia, cache, rate limit
apps/
  web/              interface do jogador
  admin/            painel administrativo separado (suporte, incidentes, auditoria)
server/ (futuro)    API autoritativa: contas, saves na nuvem, validação de operações competitivas
```

### Etapas
1. **Concluído:** ponto de extensão `NEXUS_VIEWS` e primeiro módulo isolado (`career-growth.js`).
2. Extrair camadas de `engine.js` para arquivos próprios, uma por commit, mantendo a mesma API `E` e os mesmos testes verdes.
3. Introduzir ES modules com um bundler leve só no build (esbuild, gratuito), mantendo `dist/` estático.
4. Saves com esquema versionado e exportação/importação assinada (detecção de adulteração local).
5. **Backend gratuito** (hoje já em uso parcial: Firebase Auth e Firestore para login, apelidos, logs e lista de ocultação; Salas num servidor Node próprio). Para o modo competitivo autoritativo, ainda a decidir: Supabase (Postgres + Auth, plano gratuito) ou Cloudflare Workers + D1. O motor roda igual no servidor para validar resultados competitivos (o cliente envia ações, não resultados). Detalhes em `SECURITY.md` e `DEPLOYMENT.md`.
6. Painel admin como app separado, com papéis (admin, dev, moderação, suporte) e trilha de auditoria.

### Necessidades futuras (não contratadas)
| Necessidade | Opção gratuita inicial | Gatilho para pagar |
|---|---|---|
| Hospedagem | Vercel Hobby | Uso comercial ou limites de banda |
| Contas e banco | Supabase Free | > 500 MB ou pausas por inatividade |
| Monitoramento de erros | Sentry Developer (gratuito) | Volume de eventos |
| Status | Página estática + GitHub Issues | SLA comercial |
| Backups | Dump agendado via GitHub Actions | Retenção longa ou PITR |
