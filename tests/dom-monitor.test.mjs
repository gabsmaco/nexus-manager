// DOM MONITOR (CHATGPT-REVIEW 7407917237 / 7407963996): status only from evidence, silence is never called a hang,
// credentials and personal data never shown, only this project's processes recognised, a frame renders without data.
import assert from 'node:assert/strict';
import {classify,kindOf,fmtAge,render} from '../tools/dom-monitor.mjs';
import {clean} from '../tools/dev-status.mjs';
const now=Date.parse('2026-12-04T12:00:00Z'),ago=s=>new Date(now-s*1000).toISOString();
// no telemetry at all
assert.equal(classify({now}).state,'sem telemetria');
// a recent "executando" heartbeat -> working
assert.equal(classify({hb:{state:'executando',task:'x',at:ago(30)},now}).state,'trabalhando');
// an old "executando" heartbeat with no process -> no recent evidence (never "travado" as a fact)
const stale=classify({hb:{state:'executando',task:'x',at:ago(3600)},now});assert.equal(stale.state,'sem evidência recente');assert.match(stale.why,/não confirmado/);
// a background test or collection -> waiting, with what is running
const w=classify({hb:{state:'executando',task:'x',at:ago(3600)},procs:[{kind:'coleta',pid:1}],now});assert.equal(w.state,'aguardando');assert.match(w.why,/coleta/);
// live progress counts as evidence; finished progress does not
assert.equal(classify({progress:[{name:'regressao',done:10,total:63,at:ago(20)}],now}).state,'aguardando');
assert.equal(classify({progress:[{name:'regressao',done:63,total:63,at:ago(20)}],hb:{state:'concluido',task:'x',at:ago(20)},now}).state,'ocioso');
// error heartbeat -> blocked
assert.equal(classify({hb:{state:'erro',task:'cota',at:ago(60)},now}).state,'bloqueado');
// the monitor itself is not work
assert.equal(classify({procs:[{kind:'monitor',pid:2}],now}).state,'sem telemetria');
// process recognition: only project scripts
assert.equal(kindOf('"node.exe" tools/lp-media.mjs fetch'),'coleta');assert.equal(kindOf('node live-demo/run.mjs --ci'),'live-demo');
assert.equal(kindOf('node C:\\x\\tools\\regress.mjs'),'regressao');assert.equal(kindOf('node some-other-app.js'),null);
// sanitising
const dirty='push ghp_abcdefghijklmnopqrstuvwx1234 Bearer abc.def token=xyz pin: 1234 mail a.b@c.com tel +55 11 91234-5678 em 2026-12-04';
const ok=clean(dirty);for(const bad of ['ghp_abc','abc.def','xyz','1234 ','a.b@c.com','91234'])assert.ok(!ok.includes(bad),bad+' vazou: '+ok);assert.match(ok,/2026-12-04/);
assert.equal(fmtAge(null),'desconhecido');assert.equal(fmtAge(90),'2 min');
// a frame renders with empty data and states unknowns plainly
const frame=render({now,hb:null,goal:null,reviews:null,progress:[],events:[],reg:null,q:[],media:{crest:[],staff:[]},report:null,research:null,procs:[],git:{},cpu:null,free:2**31,total:2**34},false);
assert.match(frame,/SEM TELEMETRIA/);assert.match(frame,/não instrumentado|nenhuma etapa/);assert.ok(!/\x1b\[/.test(frame),'sem cores no modo texto');
console.log('dom-monitor ok');
