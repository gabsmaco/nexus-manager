# Ícones do DOM (icones-svg)

Conjunto próprio em `ui-icons.js` (`NexusIcons.svg(id, {label})`), desenhado para o projeto com geometria simples.

- Padrão do menu: grade de 24 px, traço de 1,7, pontas arredondadas, `currentColor`.
- Conjunto próprio em geometria simples, **exceto os 5 ícones de posição (`role-*`)**, cujo traçado vem do game-icons.net (CC BY 3.0; ver `THIRD-PARTY-NOTICES.md`).

**Acessibilidade:** com rótulo, o ícone vira imagem (`role="img"` + `aria-label`); sem rótulo, é decorativo (`aria-hidden`).

| Tela | Ícones |
|---|---|
| Ultimate Team (`ui-ut.js`) | posições `role-top`, `role-jungle`, `role-mid`, `role-adc`, `role-sup`; raridades `rar-flash`, `rar-elite`, `rar-ouro`, `rar-prata`, `rar-bronze` |
| Menu inicial (`ui-startmenu.js`) | `swap` (Salas) |
| Partida, etapas (`ui-draft-phase.js`) | `check` (etapa concluída, rotulado) |
| Mensagens (`ui-inbox.js`) | `staff`, `board`, `coin`, `law`, `swap`, `trophy` |
| Complexo do clube (`ui-complex.js`) | `sun`, `dusk`, `moon` (relógio) |
| Menu lateral (`ui-shell.js`) | conjunto de glifos próprio, já existente |

Mantidos de propósito:
- a dedicatória "✦ Dedicada ao DOM" da DOM Arena;
- os botões ▶/⏸/↺ da Arena (texto de controle, `textContent`).

Teste: `tests/icons.test.mjs`. Verificação na Live Demo: passo "Ultimate Team: abrir pacote".
