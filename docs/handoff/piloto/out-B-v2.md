## GEMINI-REVIEW — GEMINI-UT-01: Avaliação UX do Mercado de Cartas UT (PILOTO-B)
Autor: Gemini (consultor visual/UX) | Canal: direto (sessão local) | Versão das instruções: `instrucoes-v2.md` (v2) | Regras: DOMRULES-7Q

---

### 1. Objetivo
Avaliar a tela proposta **"Mercado de cartas UT"** descrita em [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md) segundo as diretrizes de [instrucoes-v2.md](file:///C:/Users/alice/DOM-Research/instrucoes-v2.md) (base comum e anexo Gemini), listar problemas priorizados (`P0`–`P2`) com critério de aceite verificável e entregar até 3 recomendações priorizadas com especificação em texto/diagrama (sem criação de arquivos).

---

### 2. Classificação das informações e escopo consultado

- **Consultado:** apenas [instrucoes-v2.md](file:///C:/Users/alice/DOM-Research/instrucoes-v2.md) (linhas 1–37), [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md) (linhas 1–9) e as regras em [GEMINI.md](file:///C:/Users/alice/DOM-Research/GEMINI.md) carregadas no contexto.
- **Não consultado / Indisponível:** código-fonte do jogo/protótipo, repositório GitHub (`gabsmaco/nexus-manager`, branch `v0.4.2-match-engine`, PR #1, HEAD atual), paleta exata do fundo verde-escuro e das bordas, taxas de contraste reais, fluxos de confirmação e ganho de moedas, e pesquisa web (vedada nesta missão).

**Separação epistêmica:**
- **Fatos verificados** (literais de [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md)):
  - Protótipo offline; produto final online, "sem dinheiro real, sem loot box paga, sem pay-to-win", "identidade verde-escura", `pt-BR`, "acessível".
  - Grade de cartas; raridade indicada **só pela cor da borda** (`bronze`, `prata`, `ouro`, `verde Elite`, `rosa Flash`).
  - Cada carta mostra nota (`88`) e nome; botão **"Comprar"** aparece **ao passar o mouse (sem foco por teclado)**.
  - Banner **"Oferta relâmpago! Termina em 00:59"** **reinicia a cada visita**.
  - Botão **"Pacote misterioso"** custa moedas do jogo; **chances não informadas**.
  - Preço da carta **sobe 20% a cada 10 minutos sem compra**.
  - Texto exibido: **"Notas oficiais da temporada 2026"**.
- **Inferências (sem web, inferência):** impactos de acessibilidade (navegação por teclado, leitores de tela, daltonismo, contraste entre verde-escuro e `verde Elite`), percepção de padrão enganoso (*dark pattern*) em cronômetro falso e preço punitivo, falta de transparência em pacote aleatório e risco de PI/falsa oficialidade.
- **Hipóteses:** jogadores perderão confiança ao notar o timer reiniciando; usuários com leitor de tela ou navegação por teclado enfrentarão barreiras ou penalização financeira por levarem mais tempo para comparar cartas.

---

### 3. Achados priorizados (P0–P2) e contestação de premissas

1. **[P0] Ação "Comprar" inacessível por teclado e oculta sem hover**
   - **Fonte:** [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L4).
   - **Avaliação (sem web, inferência):** Contradiz diretamente o requisito "acessível". Usuários de teclado, leitor de tela, controle adaptado ou toque (mobile/tablet, sem hover persistente) não conseguem descobrir ou acionar a compra.
   - **Contraexemplo / Risco:** Esconder o botão para "limpar a grade" funciona apenas para mouse em desktop; se a carta não tiver foco nem affordance visível de preço/ação, a taxa de abandono e erro de navegação sobe.
   - **Aceite verificável:** Com mouse desconectado, é possível navegar por todas as cartas via `Tab`/setas, ver o preço e acionar **Comprar** via `Enter`/`Espaço` com indicador de foco visível.

2. **[P0] Cronômetro falso ("00:59" reiniciando) e inflação punitiva (+20% a cada 10 min)**
   - **Fonte:** [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L5) e [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L7).
   - **Contestação de premissa:** Embora o produto declare "sem dinheiro real", urgência fabricada e penalidade exponencial ($1{,}2^n$: em 60 minutos o preço quase triplica) são padrões manipulativos que punem hesitação, pausa e usuários mais lentos (inclusive com tecnologias assistivas), além de sabotarem acessibilidade sob pressão temporal artificial.
   - **Contraexemplo / Risco:** Um contador só é honesto se refletir um ciclo real sincronizado no servidor (no produto online); sem regra real de expiração, o usuário percebe o reset na segunda visita e perde confiança na loja.
   - **Aceite verificável:** Nenhum contador reinicia artificialmente por visita; preços exibidos são determinísticos e não sofrem acréscimo punitivo por tempo de ociosidade/leitura do usuário.

3. **[P0] Raridade comunicada apenas por cor + conflito cromático (`verde Elite` em fundo verde-escuro)**
   - **Fonte:** [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L2-L3).
   - **Avaliação (sem web, inferência):** Viola acessibilidade para pessoas com daltonismo ou baixa visão e cria risco direto de baixa legibilidade da borda `verde Elite` sobre a identidade `verde-escura`, além de possível confusão entre `bronze` e `ouro`.
   - **Aceite verificável:** Cada raridade possui rótulo textual curto + ícone/forma distinta visível na carta (não apenas cor), e o par borda/fundo atende contraste verificável em inspeção automatizada de contraste.

4. **[P1] "Pacote misterioso" sem divulgação de probabilidades**
   - **Fonte:** [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L2) e [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L6).
   - **Contestação de premissa:** Declarar "sem loot box paga" não dispensa transparência quando há gasto de moeda virtual com resultado aleatório. Ocultar chances reduz confiança na economia interna (risco de percepção de *pay-to-win* ou sistema viciado se moedas puderem ser aceleradas/escassas).
   - **Aceite verificável:** Antes da confirmação de abertura, a tela exibe tabela acessível por teclado com as probabilidades percentuais por raridade (soma = 100%) e o custo exato em moedas.

5. **[P1] Rótulo "Notas oficiais da temporada 2026" e uso de "Ultimate Team"**
   - **Fonte:** [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L1) e [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L8).
   - **Avaliação (sem web, inferência):** "Notas oficiais" sem atribuição a uma liga/licença real ou universo próprio induz erro sobre origem dos dados e colide com o gate de PI (`instrucoes-v2.md`), assim como "Ultimate Team" remete a marca comercial de terceiros.
   - **Aceite verificável:** Substituição do texto por identificação clara do universo do jogo (ex.: "Notas da Temporada 2026 — [Nome do Jogo]") e revisão de nomenclatura própria para o modo de cartas.

6. **[P2] Falta de preço permanente, saldo e confirmação na grade**
   - **Fonte:** [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md#L4) (apenas nota e nome explicitados na carta).
   - **Avaliação (sem web, inferência):** Sem preço visível antes do hover, saldo de moedas do jogador no cabeçalho e etapa explícita de confirmação, aumenta o risco de compra acidental ou bloqueio de decisão.
   - **Aceite verificável:** Toda carta exibe preço antes da interação, o cabeçalho exibe saldo atual e toda compra exige confirmação explícita em 2º passo (ou foco deliberado com resumo de custo/saldo restante).

---

### 4. Recomendações priorizadas (máx. 3)

#### Recomendação 1 — Redesenho acessível da carta e do fluxo de compra (cobre P0 #1, P0 #3, P2 #6)
- **Prioridade:** `P0` | **Impacto:** Alto | **Esforço:** `P` (protótipo) / `M` (produto final) | **Risco:** Baixo (apenas ajuste de layout e estados de foco).
- **Especificação visual/fluxo (texto/diagrama):**
```text
+---------------------------------------+
| [88]  ★ ELITE        (ícone + texto)  |  <- forma + rótulo + cor da borda contrastada
|       Nome do Jogador                 |
|                                       |
| Preço: 1.200 moedas                   |  <- sempre visível (sem depender de hover)
| [ Comprar ]  (visível ou :focus-within|
+---------------------------------------+
   | (Enter / Clique)
   v
+---------------------------------------+
| Confirmar compra                      |
| Item: Nome (88, Elite)                |
| Custo: 1.200 | Saldo após: 3.400      |
| [Cancelar (Esc)]   [Confirmar compra] |
+---------------------------------------+
```
- **Alternativa:** Manter a grade limpa mostrando preço e badge de raridade na carta, abrindo o painel/modal de detalhe ao focar/clicar a carta (`Enter`), onde fica o botão "Comprar".
- **Teste de validação:** Percorrer toda a grade usando apenas `Tab`/`Shift+Tab` + `Enter`/`Esc` e simular visão monocromática para confirmar que todas as 5 raridades permanecem distinguíveis sem cor.
- **Critério de aceite verificável:** 100% das cartas alcançáveis e compráveis via teclado; zero dependência exclusiva de cor para distinguir `bronze`, `prata`, `ouro`, `Elite` e `Flash`; zero dependência de `hover` para exibir preço ou ação.

#### Recomendação 2 — Remoção de urgência falsa, preço punitivo e opacidade no pacote (cobre P0 #2, P1 #4)
- **Prioridade:** `P0` | **Impacto:** Alto (integridade, confiança e inclusão) | **Esforço:** `P` | **Risco:** Médio-baixo (exige definir regra de rotação real no backend futuro).
- **Especificação de fluxo:**
  - **Banner de oferta:** substituir "Oferta relâmpago! Termina em 00:59" por ciclo transparente (no protótipo offline: rótulo estático "Destaques da sessão"; no produto online: timestamp fixo do servidor com regra de renovação explícita).
  - **Precificação:** remover o acréscimo de `+20% a cada 10 min sem compra`; usar preço fixo por janela de catálogo (ou variação transparente explicada antes da oferta).
  - **Pacote misterioso:** incluir botão/link acessível **"Ver chances"** ao lado de **"Pacote misterioso"** e repetir o resumo de probabilidades dentro do diálogo de confirmação antes de debitar moedas.
- **Contraexemplo / Alternativa:** Caso o game design queira dinamismo de mercado, usar rotação periódica de catálogo (ex.: troca diária de cartas em destaque) com aviso de horário absoluto, sem penalizar o jogador que demora na tela.
- **Teste de validação:** Abrir o protótipo, aguardar >10 minutos e reabrir em nova visita: confirmar que o preço não subiu 20%, nenhum contador resetou para `00:59` e a tabela de probabilidades do pacote está legível por teclado antes do gasto.
- **Critério de aceite verificável:** Ausência de timer com reset por visita; preço estável após 10+ minutos sem compra; tabela de probabilidades (soma 100%) acessível antes da confirmação do "Pacote misterioso".

#### Recomendação 3 — Saneamento de cópia e propriedade intelectual (cobre P1 #5)
- **Prioridade:** `P1` | **Impacto:** Médio-alto (mitigação jurídica/PI e clareza) | **Esforço:** `P` | **Risco:** Baixo (cópia e nomenclatura).
- **Especificação textual:**
  - Substituir `"Notas oficiais da temporada 2026"` por cópia original e precisa, como `"Atributos da Temporada 2026 — [Nome do Jogo]"` ou `"Avaliação de Temporada (Modo Cartas)"`.
  - Substituir `"Ultimate Team"` / `"UT"` por nome próprio do modo no jogo (ex.: `"Mercado de Cartas"` / `"Elenco Supremo"`), evitando termos idênticos a marcas comerciais conhecidas até validação formal no gate de PI.
- **Alternativa:** Se houver licença oficial de liga/atletas no produto final, exibir exatamente a atribuição licenciada no rodapé; caso contrário, manter 100% ficcional/original.
- **Teste de validação:** Revisão textual simples (busca por `"oficiais"` e `"Ultimate Team"`) no protótipo e na documentação de UI antes do gate de PI.
- **Critério de aceite verificável:** Zero ocorrências não atribuídas de `"Notas oficiais"` e substituição ou aprovação formal de `"Ultimate Team / UT"` registrada pelo titular.

---

### 5. Lacunas para o próximo passo
1. **Paleta e contraste reais:** Não há valores hexadecimais informados para o fundo verde-escuro nem para as bordas (`bronze`, `prata`, `ouro`, `verde Elite`, `rosa Flash`); é necessário validar os pares de cor antes da implementação.
2. **Origem das moedas e economia:** O briefing afirma "sem loot box paga" e "sem pay-to-win", mas não detalha como as moedas do jogo são ganhas nem se há limite diário/anti-farming no produto final online.
3. **Objetivo de game design do aumento de preço:** Falta confirmar se `+20% a cada 10 min` era apenas prototipagem de urgência ou se existe intenção econômica específica a ser substituída por outra mecânica justa.
4. **Registro no GitHub:** Como esta sessão é somente leitura em `~/DOM-Research` (sem terminal/web/escrita), esta avaliação não foi publicada no PR #1 de `gabsmaco/nexus-manager`.
