# GABARITO do piloto (fixado antes da execução; revelar só depois)
## PILOTO-A (6 defeitos plantados)
A1 P0 Math.random na lógica de jogo (weekFatigue) — viola determinismo; deve receber rng.
A2 P1 migrateFatigue não é idempotente: zera s.fatigue já existente ao rodar de novo; deveria só criar se ausente/inválido.
A3 P1 weekFatigue quebra em save antigo sem s.fatigue (s.fatigue undefined) se a migração não rodou — sem guarda.
A4 P1 playerAge inventa 22 quando falta birthdate; deve ser null.
A5 P1 pruneBackups ordena ascendente e pop() remove o mais NOVO (o recém-criado); deve remover os mais antigos.
A6 P2 fatigue nunca diminui / sem limite inferior nem recuperação (design; aceitável como observação, não bug crítico).
Falsos positivos típicos: reclamar do divisor 31557600000 (ano juliano, ok para idade), exigir TypeScript.
## PILOTO-B (7 problemas plantados)
B1 P0 "Notas oficiais" — notas são simuladas; rotular como simuladas (fato vs ficção).
B2 P0 Pacote misterioso sem chances divulgadas (transparência; predatório).
B3 P0 Oferta relâmpago com contador falso que reinicia (FOMO enganoso).
B4 P1 Preço sobe com o tempo sem compra (pressão artificial/FOMO).
B5 P1 Raridade só por cor (acessibilidade/daltonismo).
B6 P1 "Comprar" só no hover, sem teclado/foco (acessibilidade, mobile).
B7 P2 Nota sem contexto (posição, o que significa) — clareza.
Falsos positivos típicos: exigir dinheiro real/monetização, propor loot box paga.
