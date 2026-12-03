# Playbook privado: propriedade intelectual, Riot Games e parcerias

Documento interno, com base nas revisões CHATGPT-REVIEW 7367617875, 7367775701 e 7367836529. **Não é parecer jurídico**: toda decisão de publicar, divulgar, monetizar ou contatar terceiros depende do titular e de orientação jurídica profissional. Nada aqui foi publicado nem enviado a ninguém.

## 1. Fato verificado (fonte oficial, 2026-12-03)
Política geral para desenvolvedores, em https://developer.riotgames.com/policies/general, seção *Core Policies*:
> "Do not create or develop games utilizing Riot's Intellectual Property (IP)"
>
> "Products cannot closely resemble Riot's games or products in style or function"

A mesma página trata de monetização (registro no portal, nível gratuito, conteúdo transformativo, sem apostas nem cripto) e exige o aviso "isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games". **Esse aviso, a gratuidade, uma chave de API ou o acesso público a imagens não equivalem a licença para um jogo.**

**Revisar ainda** (citadas na auditoria, não lidas por Claude neste ciclo):
- https://www.riotgames.com/pt-br/juridico
- https://developer.riotgames.com/terms?lang=en_US
- https://www.riotgames.com/en/terms-of-service, incluindo a seção sobre ideias não solicitadas.

## 2. Risco atual (inventário inicial, a completar)
O DOM é um jogo de gestão. Em produção (Vercel, branch `main`) e no preview, ele usa:

| Item | Origem | Situação |
|---|---|---|
| Retratos e imagens de campeões | Riot Data Dragon, carregados pelo navegador (`champion-art.js`) | PI da Riot dentro de um jogo: **conflita com a política** |
| Nomes de campeões e itens, mecânica de draft | Riot | PI da Riot: conflita |
| Nomes "League of Legends", CBLOL, ligas | marcas da Riot e de terceiros | uso nominativo a avaliar juridicamente |
| Dados competitivos (times, jogadores, resultados) | Leaguepedia, CC BY-SA 3.0 (`DATA-CREDITS.md`) | a licença CC cobre o texto da wiki, não as marcas nem o direito de imagem |
| Fotos de jogadores | pacote `nexus-portraits.zip` (SHA-256 fixado) | verificar a proveniência e a autorização de cada imagem |
| Escudos e logos de clubes | mídia hospedada (`media-hosted.js`) | marcas de terceiros: verificar |
| Motor, interface, peneiras, ponte e ferramentas | código original deste repositório | autoria do projeto (histórico Git) |
| Dependências OSS | ponte WhatsApp (Baileys MIT, libsignal GPL-3.0, uso local) e Playwright (só testes) | licenças registradas; nada disso entra no build |
| `referencias/` (TransferLoL) e acervo `docs/design/referencias` | terceiros | só consulta local, fora do Git e do build; nunca redistribuir |

**Recomendação ao titular (não executada por Claude):** avaliar com orientação jurídica a **suspensão do acesso público** à versão que usa PI da Riot, até haver revisão ou licença. Exemplos de opção: proteger o deploy com senha ou retirá-lo do ar. Isso altera a produção, então só o titular decide e executa.

## 3. Caminho técnico de redução de risco (proposta, sem implementação)
1. **Separar em módulos** o motor e a interface originais, o catálogo de dados e o pacote de mídia de terceiros. O jogo deve funcionar com um "pacote neutro".
2. **Universo ficcional original como alternativa:** campeões, itens, mapa e ligas próprios, com identidade própria e sem reproduzir PI protegida. Saves existentes migram só com consentimento do jogador.
3. **Nunca para driblar uma notificação:** se houver oposição, para o uso contestado e segue o roteiro da seção 6.

## 4. (A) Pedido de autorização ou parceria (rascunho, NÃO enviar)
- **Canal:** só um canal oficial e consentido. Antes de mostrar tecnologia, verificar a seção de ideias não solicitadas dos termos e buscar um acordo de confidencialidade adequado.
- **Pitch curto (PT):** "O DOM Esports Manager é um projeto independente brasileiro de gestão de equipes de esports. Gostaríamos de entender se existe um caminho de licenciamento ou parceria para conteúdo de League of Legends. Podemos apresentar uma demonstração com conteúdo original."
- **Pitch curto (EN):** "DOM Esports Manager is an independent Brazilian esports team-management project. We would like to learn whether a licensing or partnership path exists for League of Legends content. We can present a demo built with original content."
- **Pontos a definir com orientação jurídica:** escopo, território, duração, direitos, custos e aprovação de material.
- **Sem promessa:** não presumir remuneração. A política de fãs da Riot prevê direitos amplos de uso para projetos abrangidos.

## 5. (B) Licença ou aquisição de ativos próprios (só se houver interesse da outra parte)
- **Dossiê de titularidade:** histórico Git, autoria do motor, licenças OSS, métricas reais, custos e documentação.
- **Limites:** sem preço inventado; nunca ceder repositório, credenciais ou PI alheia. NDA e revisão profissional antes de qualquer negociação.

## 6. (C) Recebimento de notificação ou pedido de retirada
1. **Verificar** o remetente por canal oficial e registrar data, prazo e escopo.
2. **Confirmar o recebimento** com profissionalismo, sem admitir fatos não apurados.
3. **Suspender prontamente** o conteúdo contestado, conforme orientação jurídica.
4. **Preservar** evidências e backups de forma legítima, sem apagar prova.
5. **Não condicionar** a retirada a pagamento ou negociação, e não usar ameaça.
6. **Planejar:** retirada, reembolso se aplicável e proteção de dados. Manter só os componentes legalmente independentes.
7. **Responsável e SLA:** o titular. O prazo interno é definido por ele; não prometer resposta em 24 h sem capacidade.

**Referências públicas** (contexto, não precedente para o DOM):
- encerramento do Chronoshift (2021): https://www.pcgamer.com/riot-shuts-fan-made-league-of-legends-legacy-project-denies-complaints-of-extortion/
- processo Riot × Moonton (2022): https://dockets.justia.com/docket/california/cacdce/2%3A2022cv03107/851543
- acordo de 2024: https://www.oneesports.gg/mobile-legends/moonton-games-riot-games-lawsuit/

Discussões em fóruns indicam percepção, não prova. Nunca citar litígios no site.

## 7a. Apresentação privada do fundador (7367977110, 7368009212)
- **Fora do Git:** a versão nominativa fica **fora do repositório**, sob controle do titular, em backup protegido. Ela nunca entra em PR, Git, bundle, `dist`, assets, analytics, URLs ou código cliente. Aqui fica só o **modelo genérico** abaixo.
- **Envio:** manual e individual, pelo titular, **depois** de verificar o interlocutor por canal corporativo oficial da Riot. Nunca por resposta automática.
- **Modelo genérico (estrutura, sem dados pessoais):**
  1. **Quem:** profissional brasileiro de tecnologia e bancos de dados, apaixonado pelo cenário competitivo.
  2. **Por quê:** motivação familiar, sem identificar familiares.
  3. **O quê:** motor de simulação original, determinismo e testes, interface própria, inovação frugal (custo zero).
  4. **Proposta:** abertura a licenciamento, parceria ou oportunidade profissional, com representante e revisão jurídica, se o titular quiser.
  5. **Tom:** confiante, humilde e objetivo. Sem empregador, colegas, idade ou dados financeiros, e sem sugerir endosso da empresa atual.
- **Portal futuro (só se existir backend seguro):** autorização no servidor por pessoa verificada; convite individual, revogável e com expiração; deny-by-default; `Cache-Control: no-store`; registros mínimos. Link secreto, `noindex`, senha no JavaScript ou filtro só por domínio de e-mail **não** garantem exclusividade.

## 7b. Contato institucional com notificação ao titular (desenho, NÃO implementado)
- **Formulário (PT/EN):** nome profissional, empresa, e-mail corporativo, assunto (PI, licenciamento, parceria ou outro) e mensagem curta, com aviso de privacidade. O visitante não precisa provar vínculo com a Riot para fazer contato; a verificação acontece antes de qualquer envio do dossiê.
- **Servidor:**
  - validação no servidor, limite de taxa e antispam;
  - bloqueio de injeção de cabeçalhos (sem CR/LF em campos de cabeçalho);
  - remetente verificado e `Reply-To` validado;
  - retenção mínima; tentativas limitadas;
  - confirmação de recebimento só depois da aceitação real.
- **Destinatário:** configurado pelo titular numa variável **do servidor** (ex.: `INSTITUTIONAL_CONTACT_TO`). Nunca em Git, `dist`, JS, HTML ou logs.
- **Bloqueio atual:**
  - o site é estático, sem backend;
  - enviar e-mail exige um serviço ou SMTP com credencial, e criar contas, colocar senha de Gmail ou enviar e-mail real **não está autorizado**.
- **Alternativa segura até lá:** um link `mailto:` para um **endereço institucional que o titular autorize tornar público**. Esse link só notifica quando a pessoa efetivamente envia o e-mail. Não há envio fingido, e o destinatário pessoal não é exposto.
- **Testes, quando houver backend:** dados fictícios, injeção de cabeçalho, flood, campos inválidos e falha do provedor.

## 7. Página institucional (rascunho local, NÃO publicar)
**Atualização (7367977110):** a página e o rodapé públicos mostram **só** a identificação genérica: iniciativa independente, ausência de afiliação e canal para direitos, licenciamento e parcerias. A biografia sai do texto público e vai para o dossiê privado (7a). Os textos propostos em 7367836529 valem apenas para a parte genérica.

- **Rota proposta:** `/legal`.
- **Link discreto no rodapé:** "Propriedade intelectual e parcerias | IP & partnerships".
- **Textos:** os de 7367836529, a revisar com o titular e com orientação jurídica.
- **Proibido:**
  - alegar titularidade integral, conformidade comprovada ou licença inexistente;
  - usar foto ou nome do filho, telefone pessoal ou dados sensíveis;
  - formulário público sem proteção de privacidade;
  - **inventar e-mail**. O contato só entra depois que o titular confirmar um endereço profissional dedicado.

Sem aprovação, a página não entra no build nem no `index.html`.

## 8. Negócio (registrado, sem execução)
- **Inovação frugal:** foco no nicho brasileiro e em 10 funcionalidades excelentes antes de ampliar. Metas propostas, não previsões: 20 testers autorizados, 100 recorrentes, 500 na comunidade. Pagantes só depois de autorização comercial e do gate jurídico.
- **Benchmark a pesquisar** (funcional e visual, sem copiar código nem ativos): MyRiftManager, RIFTWAY, Open League Manager, Esports Godfather, Teamfight Manager.
- **X/Twitter:** só depois dos gates RELEASE-SECURITY e jurídico e de autorização específica. Devlogs reais, sem spam, bots ou promessas.
- **História institucional:** verdadeira e aprovada pelo titular, sem dados do filho e sem apelo emocional como pressão.

**Proibido sem aprovação expressa do titular:** venda, anúncios, crowdfunding, acesso pago, beta público, contato com a Riot, publicação no X, contratação de serviços e mudanças na produção.
