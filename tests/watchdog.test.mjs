// Watchdog: a busy heartbeat that stops renewing is reported as stale; idle or finished beats are not; the alert fires
// once per beat; missing or corrupt data never throws and never raises a false alarm.
import assert from 'node:assert/strict';
import {judge,shouldAlert} from '../tools/watchdog.mjs';
const now=Date.parse('2026-12-09T12:00:00Z'),ago=m=>new Date(now-m*60000).toISOString();
let v=judge({state:'executando',task:'teste',at:ago(5)},now,30);
assert.equal(v.stale,false);assert.equal(v.min,5);
v=judge({state:'executando',task:'teste longo',at:ago(45)},now,30);
assert.equal(v.stale,true);assert.equal(v.level,'parado');assert.match(v.msg,/45 min/);assert.match(v.msg,/teste longo/);
assert.equal(judge({state:'testando',at:ago(30)},now,30).stale,true,'o limite conta');
for(const s of ['ocioso','concluido','aguardando-ci','erro'])assert.equal(judge({state:s,at:ago(600)},now,30).stale,false,s+' parado há horas não é alarme');
for(const bad of [null,undefined,'x',{},{state:'executando'},{state:'executando',at:'lixo'}]){const r=judge(bad,now,30);assert.equal(r.stale,false);assert.equal(r.level,'sem-dados')}
assert.equal(judge({state:'executando',at:ago(-10)},now,30).min,0,'relógio adiantado não dá número negativo');
// the alert fires once per beat
const hb={state:'executando',at:ago(60)},st=judge(hb,now,30);
assert.equal(shouldAlert(st,hb,''),true);
assert.equal(shouldAlert(st,hb,hb.at),false,'mesmo heartbeat não alerta de novo');
assert.equal(shouldAlert(st,{...hb,at:ago(50)},hb.at),true,'um heartbeat novo e também parado alerta');
assert.equal(shouldAlert(judge({state:'ocioso',at:ago(60)},now),{state:'ocioso',at:ago(60)},''),false);
console.log('watchdog: ok');
