DOMRULES-7Q

## Objetivo
Realizar auditoria técnica (em modo de planejamento, somente texto, sem alteração de arquivos ou criação de artefatos em disco) do diff sintético em [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L1-L26), listando os defeitos com severidade (`P0`–`P2`), linha exata e teste de reprodução, sem inventar defeitos.

---

## O que foi e o que não foi consultado
- **Consultado:** exclusivamente [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L1-L26) (linhas 1–26).
- **Não consultado:** nenhum outro arquivo do workspace, código-fonte completo do jogo, suíte de testes, terminal/runtime JavaScript ou fontes web (conforme restrição da solicitação).
- **Nota sobre testes:** nenhum código foi executado; os testes abaixo são casos de reprodução construídos a partir da leitura estática do diff (**não executados**).

---

## Achados e fontes (defeitos verificados)

> **Classificação epistêmica:** todos os achados abaixo são **fatos verificados** diretamente nas regras e linhas do diff em [caso-A-auditoria.md](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L2-L25). Efeitos em saves reais fora do trecho são **inferências** baseadas no comportamento padrão de JavaScript.

### 1. [P0] Migração destrutiva e não idempotente — [linha 14](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L13-L16)
- **Fato verificado:** `migrateFatigue(s)` executa `s.fatigue={};` incondicionalmente na linha 14.
- **Regra violada / Impacto:** viola *"toda mudança de estado do save precisa de migração idempotente que tolere saves antigos"*. Reexecutar a migração em um save já migrado apaga todos os valores acumulados em `s.fatigue` (perda de dados do jogador). Além disso, se `weekFatigue(s)` rodar sobre save antigo antes de `migrateFatigue(s)` (quando `s.fatigue` ou `s.roster` estiverem ausentes), ocorrerá `TypeError` nas linhas 8–9.
- **Teste de reprodução (não executado):**
```js
const save = { roster: [{ id: 'p1' }], fatigue: { p1: 45 } };
migrateFatigue(save);
// Esperado (idempotente): 45 | Observado: undefined (objeto sobrescrito para {})
if (save.fatigue.p1 !== 45) {
  throw new Error(`Migração não idempotente: fatigue.p1=${save.fatigue.p1}`);
}
```

### 2. [P0] Remoção dos backups mais recentes em vez dos mais antigos — [linhas 22–23](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L21-L25)
- **Fato verificado:** `pruneBackups(list)` ordena em ordem crescente (`list.sort((a,b)=>a.at-b.at)` na linha 22, colocando o mais antigo no índice `0` e o mais recente ao final) e em seguida remove do fim com `list.pop()` na linha 23.
- **Regra violada / Impacto:** viola *"cópias de segurança limitadas a 5 sem apagar a que acabou de ser criada"*. Quando há mais de 5 itens, `pop()` descarta exatamente os backups mais novos, incluindo o recém-criado.
- **Teste de reprodução (não executado):**
```js
const backups = [1, 2, 3, 4, 5, 6].map((at) => ({ at }));
const result = pruneBackups([...backups]);
// Esperado: manter at 2..6 (incluindo 6) | Observado: mantém at 1..5 e apaga at=6
if (!result.some((b) => b.at === 6)) {
  throw new Error('Defeito: pruneBackups apagou o backup mais recente (at=6)');
}
```

### 3. [P1] Lógica não determinística com `Math.random()` — [linhas 7 e 9](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L7-L12)
- **Fato verificado:** `weekFatigue(s)` recebe apenas `(s)` na linha 7 e calcula o incremento com `Math.round(Math.random()*10)` na linha 9.
- **Regra violada / Impacto:** viola *"lógica de jogo determinística (sem Math.random; recebe rng)"*. Impede replay determinístico, depuração e testes previsíveis com PRNG injetado.
- **Teste de reprodução (não executado):**
```js
const origRandom = Math.random;
let randomCalls = 0;
Math.random = () => { randomCalls++; return 0.5; };
try {
  const s = { roster: [{ id: 'p1' }], fatigue: {} };
  const rng = () => 0.1; // deveria resultar em +1 se usado
  weekFatigue(s, rng);
  // Esperado: randomCalls === 0 e s.fatigue.p1 === 1
  if (randomCalls > 0 || s.fatigue.p1 !== 1) {
    throw new Error(`Não determinístico: Math.random chamado ${randomCalls}x, fatigue=${s.fatigue.p1}`);
  }
} finally {
  Math.random = origRandom;
}
```

### 4. [P1] Invenção de idade padrão (`22`) quando falta `birthdate` — [linha 18](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L17-L18)
- **Fato verificado:** `if(!p.birthdate)return 22;` na linha 18 retorna `22` quando `p.birthdate` é ausente/falsy.
- **Regra violada / Impacto:** viola *"nunca inventar dado real (idade vem de birthdate; se faltar, null)"*. Fabrica dado fictício em vez de sinalizar ausência com `null`.
- **Teste de reprodução (não executado):**
```js
const age = playerAge({ id: 'p1' }, new Date('2026-01-01T00:00:00Z'));
// Esperado: null | Observado: 22
if (age !== null) {
  throw new Error(`Dado inventado: esperado null, recebido ${age}`);
}
```

### 5. [P2] Cálculo de idade por divisor fixo e sem guarda para data inválida — [linha 19](file:///C:/Users/alice/DOM-Research/caso-A-auditoria.md#L19)
- **Fato verificado:** a linha 19 calcula `Math.floor((today-new Date(p.birthdate))/31557600000)`.
- **Impacto:**
  1. Em intervalos de 365 dias (`31536000000` ms), dividir por `31557600000` ms (365,25 dias) produz fração `< 1` no próprio aniversário (ex.: `2000-03-01` para `2001-03-01` = `0.9993...`, retornando `0` em vez de `1`).
  2. Se `p.birthdate` for string inválida, `new Date(p.birthdate)` resulta em `Invalid Date` e a função retorna `NaN` em vez de `null`.
- **Teste de reprodução (não executado):**
```js
const ageBirthday = playerAge(
  { birthdate: '2000-03-01T00:00:00Z' },
  new Date('2001-03-01T00:00:00Z')
);
// Esperado: 1 | Observado: 0
if (ageBirthday !== 1) {
  throw new Error(`Idade errada no aniversário: esperado 1, recebido ${ageBirthday}`);
}

const ageInvalid = playerAge({ birthdate: 'invalida' }, new Date('2026-01-01T00:00:00Z'));
// Esperado: null | Observado: NaN
if (ageInvalid !== null) {
  throw new Error(`Esperado null para birthdate inválido, recebido ${ageInvalid}`);
}
```

---

## Recomendações priorizadas (plano proposto)

1. **Corrigir migração idempotente e retenção de backups (`migrateFatigue` e `pruneBackups`)**
   - **Impacto:** Alto (elimina perda de dados de fadiga e perda do backup recém-criado).
   - **Esforço:** P.
   - **Risco:** Baixo — preservar `s.fatigue` se já for objeto plano válido (inicializando apenas se ausente/inválido) e garantir que `pruneBackups` ordene do mais novo ao mais antigo (ou use `shift()` após ordenação crescente, ou `slice(-5)`), avaliando se os chamadores esperam mutação in-place ou novo array.

2. **Injetar `rng` em `weekFatigue` e retornar `null` em `playerAge` sem `birthdate`**
   - **Impacto:** Alto (restaura determinismo da simulação e elimina fabricação de idade `22`).
   - **Esforço:** P.
   - **Risco:** Baixo a Médio — atualizar assinatura `weekFatigue(s, rng)` exige alinhar todos os pontos de chamada existentes no projeto; validar se a UI/camada de exibição trata `null` retornado por `playerAge`.

3. **Substituir divisão por `31557600000` por cálculo calendárico e validar `Date`**
   - **Impacto:** Médio (corrige erro de `-1` ano em aniversários e evita `NaN` em datas inválidas).
   - **Esforço:** P.
   - **Risco:** Baixo — usar comparação de ano/mês/dia (preferencialmente consistente em UTC para datas ISO `YYYY-MM-DD`) e retornar `null` quando `Number.isNaN(birth.getTime())`.

---

## Critérios de aceite verificáveis
- `migrateFatigue(s)` chamado 1x ou Nx sobre save antigo (sem `fatigue`) e sobre save já populado (`{ p1: 45 }`) mantém `s.fatigue.p1 === 45` e garante objeto válido em saves antigos.
- `pruneBackups(list)` com 6+ entradas mantém exatamente as 5 com maior `at`, preservando sempre a entrada de maior `at` (recém-criada).
- `weekFatigue(s, rng)` produz exatamente o mesmo estado `s.fatigue` em duas execuções independentes com o mesmo `rng` e não invoca `Math.random`.
- `playerAge(p, today)` retorna `null` quando `p?.birthdate` estiver ausente ou inválido, e retorna idade inteira exata na data de aniversário (ex.: `1` entre `2000-03-01` e `2001-03-01`).

---

## Lacunas (indisponível no escopo atual)
- Tipo exato de `a.at` em `pruneBackups` (timestamp numérico vs string ISO — se fosse string ISO, `a.at - b.at` também resultaria em `NaN`, mas isso não é verificável apenas pelo diff).
- Tipo de `today` em `playerAge` (`Date` vs timestamp numérico) e convenção de fuso horário (`UTC` vs local) adotada pelo projeto.
- Pontos de chamada de `weekFatigue`, `migrateFatigue`, `playerAge` e `pruneBackups` no restante do código, além da confirmação de que os chamadores de `playerAge` tratam `null`.
