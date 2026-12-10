# Relatório de saneamento de dados (somente leitura)

Gerado por `node tools/data-sanitize-report.mjs --write` em 2026-12-10. **Nada foi alterado e nenhum jogador foi removido.** A regra de "Agente livre" abaixo é uma PROPOSTA que depende da aprovação do Gabriel antes de qualquer mudança de dados.

| Verificação | Jogadores |
|---|---|
| Total na base | 1655 |
| Sem time atual e sem marca de inativo | 625 |
| …agente livre pela regra proposta (última passagem terminou há até 540 dias) | 571 |
| …sem vínculo recente (última passagem mais antiga ou ausente) | 54 |
| 2 ou mais vínculos abertos em times diferentes | 61 |
| Time atual cuja última passagem já terminou | 1 |
| Contrato vencido com time atual | 211 |

## Regra proposta para "Agente livre"
Só é agente livre quem: (1) não tem time atual, (2) não está marcado como inativo (`inactiveSince`) e (3) teve a última passagem encerrada há no máximo 540 dias. Quem não cumpre (3) fica como "sem vínculo recente": **continua na base**, só não aparece como disponível sem aprovação.

## Amostras (até 8 por item)
- Dois vínculos abertos: Namiru, Benchima, Canário, Drakehero, Heartless, Kasai, Manel, Medina
- Time atual com passagem encerrada: MihawK (Nongshim Esports Academy)
- Contrato vencido: 369 (Top Esports), Ayu (Andrey Saraiva) (FURIA), BAO (Jeong Hyeon-woo) (Fluxo W7M), Ceos (paiN Gaming), Cody (Fluxo W7M), Curty (LOUD), Furyz (FURIA), Fuuu (RED Canids)
- Sem vínculo recente: 13, Avellar, BbeNj, Bipi, Bugi (Bruno Nagata), Ceo, CRa, Cuteness

## Observação sobre os números
A auditoria citou 70 jogadores com 2+ vínculos e 64 com time atual de passagem encerrada; com as definições escritas acima este relatório conta menos (a definição da auditoria era mais ampla). As contagens de 625 (sem time e sem marca de inativo) e 211 (contratos vencidos) conferem.

## Como corrigir sem perder dado
Corrigir na FONTE (Leaguepedia/PandaScore) pelo coletor, não à mão; mudança de dados só com relatório antes/depois, teste `data-integrity` e a decisão do Gabriel sobre a regra acima.
