# Kit de divulgação orgânica do DOM (preparação, sem publicação)

Pedido do responsável em 2026-12-02 (CHATGPT-REVIEW 7360687779): conta nova no X, foco no CBLOL 2027, orçamento R$ 0.

**Este kit não autoriza nenhuma publicação.** Antes de usar qualquer peça, é preciso:
1. cumprir o gate **RELEASE-SECURITY** (`docs/security/RELEASE-SECURITY.md`): nada público antes de login e anti-cheat;
2. **revisar os direitos de divulgação**: política da Riot (https://www.riotgames.com/pt-br/juridico), marcas de clubes, ligas e patrocinadores, e imagem de pessoas reais. As peças deste kit usam só ativos próprios. Capturas do jogo com retratos de campeões, mapa ou logos de terceiros **ficam fora** até essa revisão;
3. ter a **aprovação do responsável**, que cria e controla a conta. O Claude prepara materiais e o ChatGPT audita a estratégia.

Regras fixas:
- nunca se apresentar como produto oficial (Riot, CBLOL ou clubes);
- não prometer lançamento nem funcionalidades que ainda não existem;
- não divulgar preview privado sem autorização;
- nada de bots de seguir, responder ou mandar DM, nem compra de engajamento, rastreamento invasivo ou spam.

## 1. Identidade (ativos originais, `assets/`)
| Arquivo | Uso | Tamanho |
|---|---|---|
| `avatar.svg` | foto de perfil (escudo DOM) | 400×400 |
| `banner.svg` | capa do perfil | 1500×500 |
| `card-resultado.svg` | resultado simulado de partida | 1200×675 |
| `card-escalacao.svg` | escalação da carreira do usuário | 1200×675 |
| `card-contratacao.svg` | contratação **simulada** | 1200×675 |
| `card-devlog.svg` | diário de desenvolvimento ou changelog | 1200×675 |
| `card-enquete.svg` | pergunta à comunidade | 1200×675 |
| `card-marco.svg` | marco do projeto (ex.: build homologado) | 1200×675 |

Os cards de jogo trazem o selo **SIMULAÇÃO** e o aviso "Projeto independente, sem vínculo oficial". Os campos entre chaves (`{TIME}`, `{PLACAR}`) são substituídos à mão ou pelo futuro card exportável do produto.
- **Paleta:** azul-noite `#070b16` / `#0a1230`, dourado `#ffc94d` → `#ff9f1c`, magenta `#ff3d8b` e ciano `#19d3c5`.
- **Tipografia:** condensada do sistema (Barlow Condensed se disponível).

## 2. Perfis públicos relevantes (handles **a verificar** antes de qualquer menção)
| Perfil | Por quê | Handle informado | Verificado? |
|---|---|---|---|
| Luís Showtana | jornalista e mercado do CBLOL | @luisshowtana | não |
| Sheep Esports BR | notícias de mercado | SheepEsportsBR | não |
| Ilha das Lendas | comunidade e clube | @ilhadaslendas | não |
| Baiano | criador de conteúdo | @baianolol1 | não |
| Takeshi | criador de conteúdo | @takeshilol1 | não |
| CBLOL | liga oficial | @CBLOL | não |

Também entram imprensa especializada, perfis oficiais dos clubes e criadores menores de LoL BR, a levantar e verificar manualmente. A ideia é **mencionar com respeito e de forma pontual**, sem marcar em massa nem pedir RT.

## 3. Calendário de 30 dias (hipótese, depois do gate)
| Semana | Foco | Peças |
|---|---|---|
| 1 | Apresentação | post fixado; devlog "por que o DOM existe" (a dedicatória, sem expor a família além do que o responsável aprovar); 2 cards de marco |
| 2 | Mostrar o jogo | 2 clips (Central e Mercado); enquete "qual tela ver primeiro"; devlog do motor |
| 3 | CBLOL 2027 | cards de escalação e resultado simulados; thread "como tratamos fatos e rumores" (rótulos CONFIRMADO, REPORTADO, RUMOR, NÃO VERIFICADO) |
| 4 | Beta fechado | convite a testadores; FAQ/status; changelog da semana; resposta a feedback |

Ritmo: 3 a 5 posts por semana, sem automação. Responder manualmente.

## 4. Roteiros de clips (15–30 s, só telas próprias e sem ativos de terceiros até a revisão)
1. **"Da Central ao apito" (20 s):** Central → Jogar → pré-jogo com o duelo de escudos → placar final. Legenda: "Simulação própria. Projeto independente."
2. **"Mercado com fontes" (25 s):** busca no Mercado → radar com o selo "não verificado" → explicação de que só anúncio oficial confirma.
3. **"Seu clube, seu campus" (15 s):** mapa do Complexo em pixel art e zoom num prédio.
4. **"Devlog em 30 s":** antes e depois de uma tela, com uma frase sobre desempenho medido.

## 5. Textos-base
**Post fixado (rascunho):**
> DOM Esports Manager: um manager de esports feito do zero por um pai, dedicado ao filho. Simulação própria, dados públicos com fonte e rumor sempre marcado como rumor. Projeto independente, sem vínculo com Riot, CBLOL ou clubes. Em desenvolvimento.

**Convite para beta (personalizar cada um; nunca em massa):**
> Oi, {NOME}! Acompanho seu conteúdo sobre {TEMA}. Estou fazendo um manager de esports independente e gratuito, com foco no CBLOL, e queria convidar você para testar um beta fechado quando abrir. Sem compromisso e sem nenhum pedido de divulgação. Se topar, te aviso.

**FAQ/status (rascunho):**
- *É oficial?* Não. É um projeto independente.
- *É pago?* Não. Não há compras nem loot boxes pagas.
- *Os dados são reais?* Os fatos públicos vêm com fonte. Notas e potencial são simulados, e a interface diz isso.
- *Quando sai?* Sem data. Só depois de login, anti-cheat e homologação.

**Changelog semanal:** três linhas, "o que mudou / o que foi medido / o que vem", a partir do `CHANGELOG.md`.

## 6. Ações futuras no produto (depois do gate)
- **Card exportável** (resultado, escalação, contratação simulada) gerado no próprio navegador, com marca DOM e selo SIMULAÇÃO.
- **Compartilhamento voluntário** via intent do X (o usuário clica e decide). Sem publicação automática, sem token e sem API paga.
- **Landing pública e beta** só depois da homologação.

## 7. KPIs (metas são hipóteses, não promessas)
Impressões, interações, visitas à página, testadores ativos e feedback qualificado. Revisão semanal, sem rastreamento invasivo: só as métricas nativas do X e contagens agregadas.
