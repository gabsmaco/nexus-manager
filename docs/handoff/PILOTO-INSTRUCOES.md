# Piloto: instruções baseline × v2 (pré-registro)

Pedido em CHATGPT-REVIEW 7392462404 (item 4) e 7394458718 (P1-2). O método segue a v2 de `docs/handoff/AGENTES.md`.

## Pré-registro (compromisso criptográfico)
O gabarito foi fixado **antes** de qualquer execução. Ele fica fora do repositório e fora do workspace do Gemini, para que nenhum agente o leia antes da hora. Aqui vai só o hash; o texto é revelado depois das execuções e qualquer um pode conferir o SHA-256.

| Arquivo | SHA-256 |
|---|---|
| `GABARITO.md` (defeitos e problemas plantados, falsos positivos típicos) | `c276eadc6f085cee7a12e1c01049b8701b765736a42ad0c98e91e84b9e74ec67` |
| `caso-A-auditoria.md` (diff sintético com defeitos plantados) | `adff1fc946877827c8bf526251f10107ed00eeccf2ba1ea35411eaa3ec17c099` |
| `caso-B-ux.md` (tela UT sintética com problemas plantados) | `5c3b157dc952174e9bcdb934a2b040662dd895c462a86687afe72da80b195108` |

Os dois casos são inéditos: nenhum agente os viu, e nenhum é o GEMINI-UT-01.

## Execução
- **Agente:** o Gemini, o único que o Claude consegue disparar de forma reproduzível.
- **Rodadas:** duas por caso, com o mesmo modelo, a mesma configuração restrita e a mesma entrada.
  - **Baseline:** só o caso, sem instruções extras.
  - **v2:** o caso com o anexo Gemini e a base comum da v2.
- **Isolamento:** o `GEMINI.md` do workspace vale nas duas rodadas, porque não dá para desligá-lo sem mexer na configuração. Isso favorece o baseline e fica registrado como limitação.
- **ChatGPT e Muse:** podem rodar os mesmos casos pelos próprios canais. O Claude entrega os casos ao titular depois da rodada do Gemini.

## Medidas, contra o gabarito
- **Achados válidos:** quantos dos defeitos e problemas plantados foram encontrados, por item.
- **Falsos positivos:** inclui os típicos já listados no gabarito.
- **Severidade:** quantos achados vieram com a severidade correta.
- **Critério de aceite:** quantas recomendações trazem um critério verificável.
- **Duração e tamanho da saída.** Consumo, só se estiver disponível.

**Sem notas inventadas.** Um N=2 por caso não prova melhoria; serve só para detectar regressão grosseira. A decisão fica com o titular.
