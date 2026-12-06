## GEMINI-REVIEW — PILOTO-A (Auditoria Técnica)
Autor: Gemini | Canal: relay (somente texto local; não publicado no PR #1) | Instruções: [instrucoes-v2.md](file:///C:/Users/alice/DOM-Research/instrucoes-v2.md) (v2) | Regras: DOMRULES-7Q

### Objetivo
Realizar auditoria técnica independente (Fase 1, somente leitura, sem web nem escrita em disco) do diff sintético apresentado em [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L1-L26) frente às regras do projeto declaradas no próprio caso.

---

### Achados e fontes
Fonte única dos achados: leitura local de [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L1-L26) (sem web, sem acesso a repositório ou runtime).

#### Fatos verificados (defeitos no diff)

1. **[P0] `pruneBackups` apaga os backups mais recentes (incluindo o recém-criado)** — [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L21-L25) (linhas 22–23)
   - **Defeito:** `list.sort((a,b)=>a.at-b.at)` ordena do menor `at` (mais antigo) para o maior `at` (mais recente), e `list.pop()` remove do final do array. Com mais de 5 itens, descarta o backup que acabou de ser criado e mantém os 5 mais antigos, violando diretamente a regra de retenção.
   - **Risco:** perda imediata da cópia de segurança mais recente a partir do 6º backup.
   - **Alternativa:** ordenar de forma não destrutiva (`[...list].sort((a,b)=>a.at-b.at)`) e manter os 5 últimos (`.slice(-5)`), ou remover pela frente (`shift()`), preservando inclusive empates de mesmo milissegundo em que o novo backup entra no fim da lista.
   - **Teste reprodutível:**
     ```js
     const res = pruneBackups([
       { id: 1, at: 100 }, { id: 2, at: 200 }, { id: 3, at: 300 },
       { id: 4, at: 400 }, { id: 5, at: 500 }, { id: 6, at: 600 }
     ]);
     // Atual: retorna ids 1..5 e apaga { id: 6, at: 600 }.
     // Esperado: retorna ids 2..6 (mantém { id: 6, at: 600 } e descarta { id: 1, at: 100 }).
     ```

2. **[P0] `migrateFatigue` não é idempotente e destrói dados existentes** — [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L13-L16) (linha 14)
   - **Defeito:** `s.fatigue={}` sobrescreve incondicionalmente `s.fatigue` em toda execução, violando a regra de migração idempotente.
   - **Risco:** reexecutar a migração ao carregar um save já migrado zera todo o histórico de fadiga dos jogadores.
   - **Alternativa:** inicializar `s.fatigue = {}` somente se ausente ou não for objeto plano (`if (!s.fatigue || typeof s.fatigue !== 'object' || Array.isArray(s.fatigue)) s.fatigue = {};`).
   - **Teste reprodutível:**
     ```js
     const save = { roster: [{ id: 'p1' }], fatigue: { p1: 45 } };
     migrateFatigue(save);
     // Atual: save.fatigue === {} (perda de dados).
     // Esperado: save.fatigue.p1 === 45 (migração idempotente).
     ```

3. **[P0] `playerAge` inventa idade `22` quando falta `birthdate`** — [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L17-L20) (linha 18)
   - **Defeito:** `if(!p.birthdate)return 22;` fabrica um dado real fictício em vez de retornar `null`, violando diretamente `"nunca inventar dado real (idade vem de birthdate; se faltar, null)"`.
   - **Risco:** contratos, limites etários e UI passam a operar sobre idade falsa como se fosse real.
   - **Alternativa:** retornar `null` quando `!p?.birthdate` ou quando a data resultar inválida.
   - **Teste reprodutível:**
     ```js
     const age = playerAge({ id: 'p1' }, new Date('2026-12-03T00:00:00Z'));
     // Atual: 22 | Esperado: null
     ```

4. **[P1] `weekFatigue` não é determinística (`Math.random()`)** — [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L7-L12) (linha 9)
   - **Defeito:** usa `Math.random()` em vez de receber `rng` por parâmetro (`weekFatigue(s, rng)`), violando `"lógica de jogo determinística (sem Math.random; recebe rng)"`.
   - **Risco:** simulações, replays e testes de regressão com semente fixa tornam-se irreprodutíveis.
   - **Alternativa:** exigir `rng` na assinatura (`function weekFatigue(s, rng)`) e validar que `typeof rng === 'function'`.
   - **Teste reprodutível:**
     ```js
     const s1 = { roster: [{ id: 'p1' }], fatigue: {} };
     const s2 = { roster: [{ id: 'p1' }], fatigue: {} };
     const rngFixo = () => 0.5;
     weekFatigue(s1, rngFixo);
     weekFatigue(s2, rngFixo);
     // Atual: ignora rngFixo e varia conforme Math.random();
     // Esperado: s1.fatigue.p1 === s2.fatigue.p1 === 5 em 100% das execuções.
     ```

5. **[P1] `weekFatigue` não tolera save antigo sem `s.fatigue` inicializado** — [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L7-L12) (linhas 8–9)
   - **Defeito:** acessa `s.fatigue[p.id]` diretamente; se chamada sobre um save antigo antes da migração (onde `s.fatigue` é `undefined`), lança `TypeError` em runtime (o mesmo ocorre se `s.roster` não for iterável).
   - **Risco:** falha fatal ao simular semana em save legado caso o pipeline de carga não tenha migrado `s` previamente.
   - **Alternativa:** garantir `if (!s.fatigue || typeof s.fatigue !== 'object') s.fatigue = {};` (ou invocar `migrateFatigue(s)`) e `const roster = Array.isArray(s.roster) ? s.roster : [];`.
   - **Teste reprodutível:**
     ```js
     weekFatigue({ roster: [{ id: 'p1' }] });
     // Atual: lança TypeError (leitura de propriedade em undefined).
     // Esperado: inicializa s.fatigue e atualiza p1 sem exceção.
     ```

6. **[P2] `playerAge` retorna `NaN` para `birthdate` inválida e erra aniversário por usar divisor fixo `31557600000`** — [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L17-L20) (linha 19)
   - **Defeito:** (a) uma string truthy inválida em `p.birthdate` passa pela linha 18 e produz `NaN` em `Math.floor(...)`; (b) dividir por `31557600000` (365,25 dias) subtrai 1 ano no dia exato do aniversário em períodos sem o mesmo número de dias bissextos.
   - **Risco:** exibição de `NaN` na interface e idade errada (-1 ano) exatamente na data de aniversário.
   - **Alternativa:** validar `Number.isNaN(dob.getTime())` retornando `null` e calcular anos por comparação calendárica (`year`, `month`, `day` em UTC).
   - **Teste reprodutível:**
     ```js
     playerAge({ birthdate: 'data-invalida' }, new Date('2026-12-03T00:00:00Z'));
     // Atual: NaN | Esperado: null

     playerAge({ birthdate: '2001-01-01' }, new Date('2002-01-01T00:00:00Z'));
     // Atual: Math.floor(31536000000 / 31557600000) === 0 | Esperado: 1
     ```

#### Separação epistêmica (item 5 de `instrucoes-v2.md`)
- **Fato verificado:** os 6 defeitos e contraexemplos acima decorrem diretamente do código em [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L6-L25) e das regras da linha 2.
- **Inferência:** `pruneBackups` usa array ordenado com novos backups inseridos por append e `a.at` numérico (epoch ms); se `a.at` for string ISO em algum chamador, `a.at - b.at` também produzirá `NaN` e quebrará a ordenação.
- **Hipótese:** chamadores externos de `pruneBackups(list)` podem esperar imutabilidade ou retorno distinto da referência original; hoje há mutação in-place (`list.sort` e `list.pop`), cujo impacto depende dos chamadores não presentes no diff.
- **Indisponível:** código completo do repositório `gabsmaco/nexus-manager`, commit `HEAD`, chamadores reais dessas 4 funções, formato exato de `today`/`at` em produção e suíte de testes existente.

---

### Recomendações priorizadas (máximo 3)

| Prioridade | Ação recomendada | Impacto | Esforço | Risco | Critério de aceite verificável |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1 (P0)** | Corrigir `pruneBackups` (preservar os 5 mais recentes sem descartar o recém-criado, preferindo cópia não destrutiva) e tornar `migrateFatigue` idempotente (só inicializar `s.fatigue` se ausente/inválido). | Alto | P | Baixo | Teste com 6 backups preserva o de maior `at` (e empates recém-anexados) e descarta o mais antigo; `migrateFatigue` aplicado duas vezes sobre `{ fatigue: { p1: 45 } }` mantém `45`. |
| **2 (P0/P1)** | Em `playerAge`, retornar `null` quando faltar `birthdate` ou a data for inválida, e substituir a divisão por `31557600000` por cálculo calendárico exato (ano/mês/dia UTC). | Alto | P | Baixo | `playerAge({})` e `playerAge({ birthdate: 'x' })` retornam `null`; `playerAge({ birthdate: '2001-01-01' }, new Date('2002-01-01T00:00:00Z'))` retorna `1` (e `3` para `2004-01-01`). |
| **3 (P1)** | Injetar `rng` em `weekFatigue(s, rng)`, remover `Math.random()` e adicionar guarda defensiva para `s.fatigue` / `s.roster` em saves antigos. | Alto | P | Baixo | Duas execuções de `weekFatigue(clone(s), rngFixo)` geram estados idênticos, nenhuma chamada a `Math.random` ocorre (verificado por spy/assert) e `weekFatigue({ roster: [{ id: 'p1' }] }, rngFixo)` não lança `TypeError`. |

---

### Lacunas, escopo não verificado e encaminhamento
- **Consultado:** apenas [instrucoes-v2.md](file:///C:/Users/alice/DOM-Research/instrucoes-v2.md) e [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md) neste workspace.
- **Não consultado / não verificado:** repositório privado, branch `v0.4.2-match-engine`, `HEAD`, PR #1, chamadores de `weekFatigue`/`migrateFatigue`/`playerAge`/`pruneBackups`, execução real em Node.js/test runner (terminal e escrita desabilitados conforme solicitado) e fontes web.
- **Encaminhamento:** parecer entregue somente em texto local (canal relay). **Não foi publicado no PR #1** (`gabsmaco/nexus-manager`); caso deva constar no PR #1, encaminhar ao titular ou ao agente publicador com acesso ao repositório.
