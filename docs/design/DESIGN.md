# DOM Esports Manager: sistema de design

Documento original do projeto, pedido nas revisões 7385121579 e 7385149132. Ele descreve a identidade do DOM, e não a de outro produto. As referências externas servem para estudar composição e interação: nenhum ativo, CSS ou texto de terceiros entra no jogo.

## Identidade
- **Clima:** noite de final de campeonato. O fundo é grafite esverdeado, com luz de palco nos elementos de destaque.
- **Assinatura:** o acento lima (`--accent`) marca a ação principal e o foco. O dourado (`--gold`) é reservado a conquistas e notas altas.
- **Lados da partida:** azul (`--side-blue`) e vermelho (`--side-red`) aparecem só para times e alertas, nunca como decoração.
- **Homenagem:** a DOM Arena e a dedicatória "Dedicado ao meu filho, DOM." são permanentes. A dedicatória fica no rodapé, discreta.

## Tokens (`tokens.css`, carregado primeiro)
| Grupo | Tokens | Uso |
|---|---|---|
| Superfícies | `--surface-0..3` (`--bg`, `--panel`), `--line` | fundo, painéis, painel elevado, divisórias |
| Texto | `--text`, `--text-strong`, `--muted`, `--text-dim` | corpo, títulos, apoio, rótulos desativados |
| Marca | `--accent`, `--mint`/`--lime`, `--gold`, `--teal` | ação principal, destaque, conquista, informação viva |
| Estados | `--ok`, `--warn`, `--danger`, `--info`, `--side-blue`, `--side-red` | feedback e lados |
| Foco | `--focus-ring` | todo elemento interativo com `:focus-visible` |
| Tipografia | `--font-ui`, `--font-display`, `--fs-xs..3xl` (11–48 px) | interface e títulos condensados de transmissão |
| Espaço | `--sp-1..7` (grade de 4 px), `--r-sm/md/lg/pill` | espaçamentos e raios |
| Elevação | `--shadow-1`, `--shadow-2`, `--shadow-glow` | cartões, modais, foco de palco |
| Movimento | `--ease-out`, `--dur-fast/med/slow` (zerados com `prefers-reduced-motion`) | transições |
| Camadas | `--z-nav`, `--z-toast`, `--z-modal` | sobreposição |

### Regras
1. **Antes e depois:** toda migração visual-neutra roda `node tools/visual-diff.mjs capture` antes e depois e `compare` entre as pastas; diferença acima de ruído de arredondamento (delta 1/255) precisa de justificativa.
1. **Valores literais:** código novo não escreve cor nem `font-size` em px fora de `tokens.css`. `tools/token-lint.mjs` mede isso por arquivo e trava regressões pela linha de base em `docs/design/token-baseline.json`, que só pode diminuir.
2. **Uma variável, um dono:** cada propriedade global é definida num único arquivo, e o lint acusa definições repetidas. Variáveis locais de componente usam prefixo próprio (ex.: `--ut-bg` nas cartas).
3. **Migração por tela:** cada tela troca os valores soltos pelos tokens numa etapa. Antes e depois, rodar `responsive-audit`, `visual-gate`, `boot-filmstrip`, `token-lint` e a Live Demo. Nada de nova camada de CSS por cima do legado.
4. **Acessibilidade (verificada em `tests/token-contrast.test.mjs`; foco global em `tokens.css`):** contraste WCAG AA para texto (o `--muted` sobre `--panel` precisa de pelo menos 4,5:1), foco sempre visível, teclado em tudo e respeito a `prefers-reduced-motion`.
5. **Dados:** notas, potencial, reputação e patrocínio são simulados, e a interface diz isso. Uma foto ausente vira um substituto rotulado, nunca um rosto inventado.

## Densidade e breakpoints
- Celular: 360–430 px. Tablet: 768–1024 px. Desktop: 1366 px e acima. Zoom de 125% em 1366 conta como desktop estreito.
- Tabelas densas (mercado, finanças, comissão) rolam na horizontal dentro do próprio contêiner; a página nunca rola de lado (`responsive-audit`).

## Referências estudadas
Para cada tela registramos só o princípio adaptado, nunca o ativo.

| Tela | Princípio | Origem do estudo |
|---|---|---|
| Arena | placar central, momentos na linha do tempo, painéis laterais por time | HUD de espectador e kit de replay (acervo local) |
| Complexo | ilha com eixos viários, marcadores com contador, rótulo sob demanda | captura noturna de campus (acervo local) |
| Mercado e finanças | tabela densa com filtros fixos, estados vazios explicativos | Tabler (MIT): leitura de padrões, código próprio |

Dashboard, elenco, scouting e UT ganham três referências cada quando forem redesenhadas.

## Ativos licenciados permitidos
- **Kenney** (CC0): livre, mas registrado no `IP-INVENTORY`.
- **game-icons.net** (CC BY 3.0): atribuição ícone a ícone em `DATA-CREDITS.md`, SVG copiado para o repositório e sem CDN.
- **Iconify:** só conjuntos com licença verificada um a um (MIT/Apache/CC0), baixados como SVG; nunca a API em tempo de execução.
