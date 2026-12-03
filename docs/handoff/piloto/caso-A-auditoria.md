# PILOTO-A — auditoria técnica (caso inédito, sintético)
Revise o diff abaixo de um jogo de gestão em JavaScript. Regras do projeto: lógica de jogo determinística (sem Math.random; recebe rng), toda mudança de estado do save precisa de migração idempotente que tolere saves antigos, nunca inventar dado real (idade vem de birthdate; se faltar, null), cópias de segurança limitadas a 5 sem apagar a que acabou de ser criada.
Liste os defeitos com severidade (P0–P2), linha e um teste que os reproduza. Não invente defeitos.

```diff
+// Fadiga semanal dos jogadores (novo campo s.fatigue por jogador)
+function weekFatigue(s){
+  for(const p of s.roster){
+    s.fatigue[p.id]=(s.fatigue[p.id]||0)+Math.round(Math.random()*10);
+    if(s.fatigue[p.id]>100)s.fatigue[p.id]=100;
+  }
+}
+function migrateFatigue(s){
+  s.fatigue={};
+  return s;
+}
+function playerAge(p,today){
+  if(!p.birthdate)return 22;
+  return Math.floor((today-new Date(p.birthdate))/31557600000);
+}
+function pruneBackups(list){
+  list.sort((a,b)=>a.at-b.at);
+  while(list.length>5)list.pop();
+  return list;
+}
```
