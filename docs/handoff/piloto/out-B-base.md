`DOMRULES-7Q`

## Escopo consultado e não consultado
- **Consultado:** apenas [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md) (linhas 1–9).
- **Não consultado:** demais arquivos do workspace, código/repositório, terminal, fontes externas na web (como WCAG, diretrizes de lojas ou legislação aplicável). Não foram criados artefatos em disco nem realizadas alterações.

---

## 1. Objetivo
Avaliar a proposta de tela **"Mercado de cartas UT"** descrita em [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md), contestar premissas frágeis, listar problemas priorizados (`P0–P2`) com critérios de aceite verificáveis e propor um plano de correção em texto (sem execução até sua validação).

---

## 2. Achados e Fontes (separação epistêmica)
- **Fatos verificados** (linhas 1–8 de [caso-B-ux.md](file:///C:/Users/alice/DOM-Research/caso-B-ux.md)):
  - Trata-se de protótipo offline para produto final online, em `pt-BR`, com identidade `verde-escura`, requisito de ser `acessível`, e promessas de `sem dinheiro real`, `sem loot box paga` e `sem pay-to-win`.
  - Grade de cartas onde a raridade é indicada **só pela cor da borda** (`bronze`, `prata`, `ouro`, `verde Elite`, `rosa Flash`).
  - Cada carta exibe `nota (88)` e `nome`; o botão `"Comprar"` aparece **ao passar o mouse** (`sem foco por teclado`).
  - Banner `"Oferta relâmpago! Termina em 00:59"` **reinicia a cada visita**.
  - Botão `"Pacote misterioso"` custa moedas do jogo, com **chances não informadas**.
  - Preço da carta **sobe 20% a cada 10 minutos sem compra**.
  - Texto exibido: `"Notas oficiais da temporada 2026"`.
- **Inferências / Hipóteses:** impactos de acessibilidade, risco de padrão manipulativo (*dark pattern*), risco econômico/UX e possível risco de marca/propriedade intelectual ou regulatório são inferidos a partir dos fatos do briefing.
- **Indisponível:** verificação em fontes primárias externas (não consultadas por restrição do pedido), paleta exata (valores de cor/contraste), layout completo, fluxo pós-compra e documentação de eventual licença 2026.

---

## 3. Problemas Priorizados (`P0–P2`) e Critérios de Aceite

### `[P0]` Ação de compra bloqueada para teclado, toque e leitores de tela
- **Fato:** o botão `"Comprar"` só aparece ao passar o mouse e não recebe foco por teclado (linha 4).
- **Inferência e contestação:** inviabiliza a tarefa principal da tela para usuários de teclado, tecnologia assistiva e dispositivos sem *hover* (toque), contradizendo diretamente o requisito `"acessível"`.
- **Alternativa simples:** manter `"Comprar"` visível e focável em cada card (ou tornar o card inteiro um gatilho acessível para detalhe/compra), com rótulo único por carta (ex.: `"Comprar [Nome]"`).
- **Critério de aceite verificável:** 100% das cartas permitem navegar até a ação de compra via `Tab`/`Shift+Tab`, acionar via `Enter`/`Espaço` e toque único, exibir indicador de foco visível e expor nome acessível contendo o nome da carta, sem depender de *hover*.

### `[P0]` Cronômetro de oferta enganoso que reinicia a cada visita
- **Fato:** o banner `"Oferta relâmpago! Termina em 00:59"` reinicia a cada visita (linha 5).
- **Inferência e contestação:** urgência artificial (padrão manipulativo) que destrói a confiança do usuário e não se sustenta tecnicamente num protótipo offline. Se não há prazo real compartilhado, a premissa do contador deve ser descartada.
- **Alternativa simples:** remover o cronômetro simulado; no produto online, exibir apenas ofertas com horário final real controlado pelo servidor (e no protótipo offline, usar estado estático rotulado como demonstração).
- **Critério de aceite verificável:** recarregar ou revisitar a tela não reinicia nenhum cronômetro; se existir oferta por tempo limitado no produto online, o tempo restante reflete o relógio do servidor e o banner muda para estado encerrado ao zerar.

### `[P0]` Alegação de `"Notas oficiais da temporada 2026"` sem base verificada
- **Fato:** a tela exibe `"Notas oficiais da temporada 2026"` (linha 8).
- **Inferência / Hipótese:** o termo `"oficiais"` sugere endosso ou licenciamento de entidade/liga externa; sem autorização comprovada (indisponível no briefing), cria risco jurídico/reputacional (hipótese sujeita à existência ou não de contrato) e de comunicação enganosa ao jogador.
- **Alternativa simples:** substituir por texto neutro sobre o próprio jogo (ex.: `"Atributos internos — Temporada 2026"`), mantendo `"oficiais"` apenas se houver prova documental de licença.
- **Critério de aceite verificável:** o termo `"oficiais"` é removido da interface ou vinculado a registro formal de licença aprovado pelos responsáveis; a cópia visível identifica claramente que as notas são do próprio jogo.

### `[P1]` Raridade dependente só de cor + risco de baixo contraste no verde-escuro
- **Fato:** raridade indicada apenas pela cor da borda (`bronze`, `prata`, `ouro`, `verde Elite`, `rosa Flash`) sobre identidade `verde-escura` (linhas 2–3).
- **Inferência:** exclui usuários com daltonismo, baixa visão e leitores de tela; além disso, borda `verde Elite` sobre fundo `verde-escuro` tende a ter contraste insuficiente, e `bronze`/`ouro` podem se confundir.
- **Alternativa simples:** usar codificação redundante gratuita: cor + rótulo textual curto (ex.: `"Elite"`) + ícone/padrão geométrico distinto no card, com contorno neutro separando a borda do fundo.
- **Critério de aceite verificável:** todas as 5 raridades exibem texto + símbolo distinto legíveis visualmente e por leitor de tela, continuam distinguíveis em simulação de escala de cinza/daltonismo e atendem ao contraste mínimo de interface entre borda/badge e fundo verde-escuro em inspeção automatizada.

### `[P1]` `"Pacote misterioso"` sem informar probabilidades
- **Fato:** o botão `"Pacote misterioso"` consome moedas do jogo e não informa chances (linha 6).
- **Inferência / Hipótese:** mesmo sem dinheiro real, gastar moeda de progressão sem transparência gera percepção de manipulação e prejudica a promessa de jogo justo; pode também colidir com exigências de transparência de plataformas/leis caso haja mudança futura de monetização (hipótese).
- **Alternativa simples:** exibir custo em moedas, resumo das probabilidades por raridade antes do débito e botão de confirmação explícita.
- **Critério de aceite verificável:** ao acionar `"Pacote misterioso"`, uma etapa prévia acessível por teclado mostra o custo exato e a tabela completa de probabilidades por raridade somando 100%, sem debitar moedas antes da confirmação explícita do usuário.

### `[P1]` Inflação punitiva de `+20%` a cada 10 minutos sem compra
- **Fato:** o preço da carta sobe `20%` a cada `10 minutos` sem compra (linha 7).
- **Inferência e contestação:** crescimento composto de 20% a cada 10 min (cálculo sobre o dado do briefing: ~`2,99x` em 1 hora) penaliza quem compara opções ou precisa de mais tempo por necessidade de acessibilidade cognitiva/motora, além de inverter a lógica de baixa demanda (onde ausência de compra não deveria inflacionar preço) e criar pressão artificial incompatível com o posicionamento ético do produto. Também não define escopo (por usuário ou global) nem teto.
- **Alternativa simples:** eliminar o acréscimo por inatividade/tempo sem compra e usar preço fixo por carta/raridade (ou regra transparente com teto documentado e preço travado durante a visualização/compra).
- **Critério de aceite verificável:** o preço de nenhuma carta aumenta por tempo decorrido sem compra durante a navegação; eventuais atualizações de preço no produto online possuem teto explícito e não alteram o valor entre o clique em `"Comprar"` e a confirmação.

### `[P2]` Informações incompletas no card e transição protótipo offline -> online
- **Fato:** cada carta mostra apenas `nota (88)` e `nome`, em protótipo offline destinado a produto online (linhas 2 e 4).
- **Inferência:** falta o **preço** visível na carta, o **saldo de moedas** do usuário, feedback de confirmação/erro e indicação de que valores do protótipo offline são simulados (além de previsão de estados de carregamento/falha de rede para o modo online).
- **Critério de aceite verificável:** cada card exibe nome, nota, raridade (texto/ícone/cor) e preço em moedas; a tela exibe saldo atual, trata saldo insuficiente sem quebrar o fluxo, e o protótipo offline identifica claramente dados simulados.

---

## 4. Plano de Ação — Até 3 Recomendações Priorizadas

1. **Corrigir integridade, transparência e regras econômicas (`P0` + `P1` econômicos)**
   - **Escopo:** remover cronômetro que reinicia, substituir `"oficiais"` (salvo licença comprovada), remover inflação de `+20%/10min` e adicionar tabela de probabilidades + confirmação no `"Pacote misterioso"`.
   - **Impacto:** Alto | **Esforço:** P–M | **Risco:** Baixo (depende apenas de validação de copy e regra final de preços).
2. **Garantir acessibilidade estrutural de interação e contraste (`P0` + `P1` visuais)**
   - **Escopo:** tornar `"Comprar"` visível/focável por teclado e toque, incluir rótulo textual + ícone nas 5 raridades e ajustar contraste das bordas/badges sobre o verde-escuro.
   - **Impacto:** Alto | **Esforço:** P | **Risco:** Baixo (pequeno ajuste de densidade visual dos cards).
3. **Completar informações do card e preparar estados offline/online (`P2`)**
   - **Escopo:** exibir preço no card, saldo do jogador, confirmação de compra/erro e marcação explícita de protótipo offline + estados de rede para a versão online.
   - **Impacto:** Médio | **Esforço:** M | **Risco:** Médio (depende da definição final do modelo de dados da carta e contrato de API futura).

---

## 5. Lacunas
- Paleta exata (`hex`) do fundo verde-escuro e das 5 bordas para cálculo numérico de contraste.
- Fluxo pós-clique em `"Comprar"` e `"Pacote misterioso"` (modal, confirmação, repetição de cartas, limite de inventário).
- Origem real da tabela de preços, regra de reposição do mercado online e comprovação (ou ausência) de licença para a temporada 2026.
- Verificação externa (web) de requisitos específicos de lojas/normas aplicáveis, não realizada neste atendimento.

Se aprovar este plano de correções (ou quiser ajustar alguma premissa, como a regra definitiva de preços ou o texto da temporada), informe qual frente deseja detalhar na próxima etapa.
