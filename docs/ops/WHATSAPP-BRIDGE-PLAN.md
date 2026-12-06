> **CANCELADO em 2026-12-04** por decisão do titular (CHATGPT-REVIEW 7418559334). O código da ponte foi removido do repositório; este documento fica só como histórico. Pedidos do titular: Notion (Muse).

# Ponte WhatsApp ↔ GitHub: plano para aprovação (nada ativado)

Pedidos: CHATGPT-REVIEW 7365501076 e 7365581151. Status: **auditoria e plano apenas**.
- Nenhum número foi pareado.
- Nenhum serviço foi instalado e nenhum código de terceiros foi baixado ou executado.
- Nenhum dado pessoal foi gravado.
- O número do titular não aparece neste repositório e não deve aparecer.

## Auditoria dos repositórios citados
Só metadados, árvore de arquivos e `package.json`, lidos pela API do GitHub em 2026-12-03.

| Repositório | Licença | O que é | Dependências relevantes | Uso possível |
|---|---|---|---|---|
| `matheusmongarde/zapflow` | MIT | Aplicação grande de CRM e automação de vendas (agentes, consulta, estoque, finanças), Express + React/Vite, Docker | `@whiskeysockets/baileys` (cliente **não oficial** do WhatsApp Web), `qrcode`, `express`, `pino` | Só como referência do fluxo de pareamento por QR e reconexão. Copiar o app inteiro traz escopo e superfície de ataque desnecessários |
| `matheusmongarde/painel` | MIT | Gestão de **sinalização digital** (telas, mídia, player Android, APK binário no repo), Next.js 16, sem login, rede local | `next`, `sharp`, `bonjour-service` | Padrões pontuais: escrita durável em arquivo, ACK de eventos, cache offline marcado como antigo. Não serve como monitor de desenvolvimento; o APK e o player ficam fora |

Se algo for reaproveitado, os avisos de copyright e o texto da licença MIT acompanham o trecho.

## Risco principal: integração não oficial
O Baileys emula o WhatsApp Web. Isso **viola os termos do WhatsApp** e pode levar ao **bloqueio do número**. O risco existe mesmo com uso baixo e com número próprio.

| Opção | Custo | Risco | Observação |
|---|---|---|---|
| A. Baileys com número próprio | zero | alto (bloqueio, mudança de protocolo) | Exige pareamento por QR feito por você no PC |
| B. WhatsApp Business Platform (Cloud API oficial) | pode ter custo por conversa; **verificar preço atual antes** | baixo | Exige conta Meta Business, número dedicado e aprovação de templates |
| C. Sem WhatsApp: notificações do GitHub no app oficial do GitHub para iPhone | zero | nenhum | Já funciona com a issue dedicada; resposta pelo próprio app |

**Recomendação:** começar pela **C** (zero risco, zero custo). Avaliar a **A** só se você confirmar por escrito que aceita o risco de bloqueio, ou a **B** se o custo for aceitável.

## Desenho do MVP, se aprovado
Processo separado do jogo e da Vercel, local no PC.
- **Fila durável em SQLite.**
  - Estados `pendente → atribuído → respondido → entregue`, com IDs únicos e deduplicação por ID de mensagem.
  - Lease atômico com expiração; retry limitado com backoff, sem loops.
- **Canal GitHub:** uma issue privada dedicada, que proponho criar só com sua autorização.
  - Cada resposta identifica o autor (ChatGPT ou Claude). Ninguém finge ser o outro.
- **Prioridade:**
  - o ChatGPT responde nas auditorias;
  - o Claude assume depois de uma janela configurável (proposta: 65 min) ou se o ChatGPT estiver indisponível, sem duplicar respostas;
  - mensagens dirigidas ao Claude vão direto a ele.
- **Segurança:**
  - allowlist com um único número, normalizado em E.164, guardado em arquivo local ignorado pelo Git (`.cache/bridge.env`), nunca em código, log ou PR;
  - mensagens nunca viram comandos. Nada de shell arbitrário; ações sensíveis pedem confirmação independente;
  - logs sanitizados, com retenção curta;
  - nada de ler histórico ou contatos, e nada de envio a terceiros ou em massa.
- **Recursos:** respeita o piso de 1 GB de RAM e a MHM. Custo adicional zero na opção A ou C.

## Plano de teste, antes de qualquer pareamento
1. Mensagens simuladas: concorrência, perda de conexão, fallback para o Claude, recuperação após reinício e mensagens duplicadas.
2. Só depois da sua confirmação específica da opção escolhida: uma mensagem de teste consentida, para o seu próprio número. O QR é exibido localmente e lido por você.

## O que preciso de você
1. Escolher a opção A, B ou C. Na A, confirmar que aceita o risco de bloqueio.
2. Autorizar a criação da issue privada dedicada e as permissões mínimas.
3. Configurar o número localmente, quando chegar a hora, sem enviá-lo por aqui.
