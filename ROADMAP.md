# Roadmap

Ordem definida pelo impacto no jogo e pelas lacunas em `FEATURE-COMPARISON.md`. Cada item só conta como concluído com teste executado e, quando houver interface, validação no navegador.

## Concluído
- [x] Fearless BO5 validado ponta a ponta (jogo 5 forçado, 50 campeões distintos) — `tests/fearless.test.mjs`
- [x] Guarda de Fearless para bases com poucos campeões (demo)
- [x] Evolução por idade real, potencial simulado, reputação e patrocínios — `career-growth.js`
- [x] Correção: treino de mecânica inflava elencos até 99
- [x] Matriz comparativa com a referência

## Agora (próximos ciclos)
1. **Draft alternado de verdade:** ordem oficial de bans (3-3, 2-2) e picks (1-2-2-1 / 2-2-1), lado azul/vermelho, IA que responde a cada pick, counter pick e flex pick. Testes de regras (nenhum campeão repetido, ordem respeitada, Fearless).
2. **Motor de partida:** evitar decisão só pela soma de atributos. Comportamento por perfil (agressivo, seguro, shotcaller), fase do jogo, matchups de rota. Alma de dragão, Ancião, Vastilarvas. Relatório de MVP e notas por partida.
3. **Scouting:** potencial escondido até relatório do olheiro; custo e prazo.
4. **Finanças mensais:** fluxo de caixa, previsão de 6 meses, gráfico de receitas × despesas.
5. Teste de navegador no CI (Playwright com Chromium do runner).

## Depois
- Comissão técnica (analista, auxiliar, olheiros) com efeitos medidos em teste.
- Base / academia com jogadores gerados claramente marcados como fictícios.
- Empréstimos e multa rescisória; negociação com contraproposta.
- Moral de vestiário: rachas e eventos (sem expor pessoas reais a situações inventadas: eventos negativos usam linguagem neutra).
- Regra de importados e residência.
- Formatos: fase suíça, dupla eliminação, MSI/Mundial simulados.
- Redesign premium por tela (dashboard, perfil, comparação, mercado, draft, partida).
- Divisão gradual de `engine.js` em módulos (ver `ARCHITECTURE.md`).

## Plataforma (quando houver demanda)
- Contas e saves na nuvem (plano gratuito), servidor autoritativo para modos competitivos.
- Painel admin, chamados de suporte, página de status (ver `SUPPORT.md`).
- Rankings e ligas online.

## Fora de escopo
- Cobranças reais, loot boxes pagas, vantagem competitiva paga.
- Cópia de código, arte, sons ou textos de terceiros.
- Postagens reais de redes sociais ou rumores atribuídos a pessoas reais.
