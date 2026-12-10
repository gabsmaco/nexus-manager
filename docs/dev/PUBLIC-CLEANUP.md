# Limpeza pública do beta (MSG-128/129/130) — o que mudou e o que falta (10/12)
Regra do Gabriel (MSG-130): **nenhum conteúdo do jogo foi ou será removido** (fotos, escudos, jogadores, times, ligas, dados, nomes). A limpeza é só de texto e interface de desenvolvimento, mais acréscimos legais.

## Feito (commits 2005d4f, 2f67576 e este)
| Onde | Antes | Depois |
|---|---|---|
| Selo fixo na página publicada (`tools/publish-test.mjs`) | "TESTE <data> · versão … + escudos e camisas + login Google … · <minha nota do commit>" | "Projeto de fã, sem afiliação nem licença da Riot Games ou dos clubes · versão <sha>" |
| Salas, sem servidor | "Servidor de salas ainda não configurado… depende do servidor autoritativo do beta" | "Salas online em breve. Jogar contra outra pessoa ainda não está disponível…" |
| Salas, servidor fora do ar | "…roda no computador do dono do jogo e pode estar desligado" | "Servidor de salas indisponível agora. Tente de novo mais tarde." |
| Página de convite (`/online`) | "Se o botão não abrir, o computador anfitrião está desligado." | frase removida |
| Cabeçalho da página | só `<title>` | descrição, Open Graph e Twitter card (preview de link) |

## Testes novos
- `tests/browser/public-words.mjs`: visita todas as telas do menu (15) e falha se achar beta, MSG-xx, TODO, undefined, null, NaN, [object, P1-xx, "Lote A", convidado-teste, debug, em construção, demo, Lab. Tem controle negativo (a regex precisa pegar exemplos). Foi rodado também sobre a árvore que de fato é publicada (com o selo). Só olha TEXTO.
- `tests/browser/public-console.mjs`: primeira visita em 390 px, console limpo, nenhuma requisição falha, nenhum host fora do próprio site (exceto `ddragon.leagueoflegends.com`, a CDN pública da Riot que serve os ícones de campeões; é comportamento existente e foi mantido), sem rolagem horizontal. Medido: evento load em 764 ms e conteúdo na tela em 791 ms (Edge headless, localhost; não é medida de rede real).

## Já existe
Aviso legal no selo; privacidade e termos em `privacidade.html` (o que a conta guarda, como apagar a conta); créditos em `DATA-CREDITS.md` (Leaguepedia CC BY-SA e outras fontes).

## Falta (e quem resolve)
| Item | Quem | Observação |
|---|---|---|
| Canal de **contato/feedback/denúncia** visível ao jogador | **Gabriel** (decidir o e-mail ou formulário) | Sem isso não divulgar o link (MSG-129). Eu coloco onde ele mandar. |
| Revisão das regras do Firebase e caminho de apagar conta | **Gabriel** (publica as regras no console) + eu preparo | Regras atuais em `firebase/firestore.rules`; `logs` já tem retenção de 30 dias. |
| Varredura de telas em outros estados (modais, toasts, erros, Salas de teste local, tutorial) | eu | A varredura de hoje cobre 15 telas com uma carreira nova. |
| Explicações longas do motor e avisos que só interessam a quem desenvolve | eu, **com cuidado** | Subjetivo: falta uma lista tela a tela. Mantêm-se as probabilidades dos pacotes e os rótulos "estimado". |
| Primeira visita com tutorial curto e pulável; estados vazios e de erro; contraste e teclado | eu | Parte já coberta por testes existentes (focus-visible, tutorial); falta auditoria no celular real. |
| Desempenho em rede real | eu / Gabriel | A medida de hoje é local. |
Produção continua PROIBIDA.
