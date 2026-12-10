// S7 (MSG-118): every IMPRENSA entry of the CBLOL radar names its source and says when there is no URL; the market UI shows the source.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const w={};vm.runInNewContext(fs.readFileSync(new URL('../roster-data.js',import.meta.url),'utf8'),{window:w});
let n=0;
for(const s of Object.values(w.NEXUS_ROSTER_DATA.seasons))for(const rg of Object.values(s.regions||{}))for(const e of rg.entries||[])if(e.status==='IMPRENSA'){n++;
 assert.ok(e.source&&String(e.source.name||'').length>10,'IMPRENSA sem fonte nomeada: '+e.id);
 assert.ok(e.source.url||/sem URL/i.test(e.source.name),'sem URL e sem aviso: '+e.id)}
assert.ok(n>0,'há entradas de imprensa para checar');
const ui=fs.readFileSync(new URL('../ui-market.js',import.meta.url),'utf8');
assert.ok(ui.includes("' · Fonte: '")&&ui.includes("IMPRENSA:'Não confirmado'")&&ui.includes('válido até'),'a interface mostra rótulo "não confirmado", fonte genérica e validade');
assert.ok(ui.includes("e.status==='IMPRENSA'?'imprensa, não confirmado'"),'a tela não imprime o nome do jornalista de relatos de imprensa (o dado guarda a fonte)');
// the validity really computes (a lost backslash in the date regex once made it always empty)
const i0=ui.indexOf('const pressValid='),src=ui.slice(i0,ui.indexOf('};',i0)+2);const pressValid=new Function(src+';return pressValid')();
assert.equal(pressValid({source:{published:'2026-12-01'}}),' · válido até 31/12/2026','validade = publicação + 30 dias');assert.equal(pressValid({source:{}}),'');
console.log('roster-press-source ok ('+n+' entradas)');
