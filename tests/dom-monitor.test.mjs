// DOM MONITOR (CHATGPT-REVIEW 7407917237 / 7407963996): status only from evidence, silence is never called a hang,
// credentials and personal data never shown, only this project's processes recognised, a frame renders without data.
import assert from 'node:assert/strict';
import {classify,kindOf,fmtAge,render,pulse} from '../tools/dom-monitor.mjs';
import {clean,atomic} from '../tools/dev-status.mjs';
import {mkdtempSync,readFileSync as rfs,renameSync as rn} from 'node:fs';
import {tmpdir} from 'node:os';
import {join as pj} from 'node:path';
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
assert.match(frame,/CLAUDE: PARADO/);assert.match(frame,/nenhum sinal registrado/);assert.match(frame,/não instrumentado|nenhuma etapa/);assert.ok(!/\x1b\[/.test(frame),'sem cores no modo texto');
// pulse: the big banner answers from the freshest real signal only
{const now=Date.parse('2026-12-04T12:00:00Z'),ago=s=>now-s*1000;
 assert.equal(pulse({now,procs:[{kind:'live-demo',pid:7}]}).level,'run','a running project process is proof of work');
 assert.equal(pulse({now,procs:[{kind:'monitor',pid:1}]}).level,'stopped','the monitor itself is not work');
 const live=pulse({now,session:ago(20)});assert.equal(live.level,'live');assert.match(live.line,/sessão/);assert.equal(Math.round(live.ago),20);
 assert.equal(pulse({now,session:ago(300)}).level,'think');assert.equal(pulse({now,session:ago(1200)}).level,'quiet');assert.equal(pulse({now,session:ago(4000)}).level,'stopped');
 const e=pulse({now,session:ago(900),edits:[{f:'engine.js',t:ago(30)}]});assert.equal(e.level,'live');assert.match(e.line,/editou engine.js/,'freshest signal wins');
 assert.equal(pulse({now}).level,'stopped');assert.match(pulse({now}).line,/nenhum sinal/);
 const txt=render({now,hb:null,goal:null,reviews:null,progress:[],events:[],reg:null,q:[],media:{crest:[],staff:[]},report:null,research:null,procs:[],git:{},cpu:1,free:4*2**30,total:12*2**30,session:ago(10),edits:[{f:'x.js',t:ago(5)}]},false);
 assert.match(txt.split('\n')[1],/CLAUDE: TRABALHANDO AGORA/,'banner at the top');assert.match(txt,/arquivos mexidos agora: x\.js/);
 assert.match(txt,/Nada depende de você agora/);
 // owner needs: open tasks with needsOwner listed under the band; done ones hidden; blocked reasons shown
 const q=[{id:'a',state:'bloqueado',blockedBy:'decisão do titular',needsOwner:'Escolher a regra X'},{id:'b',state:'feito',needsOwner:'antiga'},{id:'c',state:'pendente'}];
 const t2=render({now,hb:null,goal:null,reviews:null,progress:[],events:[],reg:null,q,media:{crest:[],staff:[]},report:null,research:null,procs:[],git:{},cpu:1,free:4*2**30,total:12*2**30,session:ago(10),edits:[]},false);
 const lines=t2.split('\n'),i=lines.findIndex(l=>/PRECISA DE VOCÊ \(1\)/.test(l));assert.ok(i>0&&i<8,'owner box right under the band');
 assert.match(t2,/Escolher a regra X \[a\]/);assert.ok(!/antiga/.test(t2),'done tasks hidden');assert.match(t2,/a · motivo: decisão do titular/)}
// status write survives a reader holding the file (Windows EPERM, incident promote-a4fcbdd-eperm) and never throws
{const d=mkdtempSync(pj(tmpdir(),'ds-')),f=pj(d,'s.json');let n=0;
 const flaky=(a,b)=>{if(++n<3){const e=new Error('busy');e.code='EPERM';throw e}rn(a,b)};
 assert.equal(atomic(f,'{"a":1}',{rename:flaky,waitMs:1}),true);assert.equal(rfs(f,'utf8'),'{"a":1}');assert.equal(n,3,'retried');
 const stuck=()=>{const e=new Error('busy');e.code='EBUSY';throw e};assert.equal(atomic(f,'{}',{rename:stuck,tries:3,waitMs:1}),false,'gives up without throwing')}
// a status query killed by its time limit leaves .git/index.lock behind (08/12): periodic queries must not lock
assert.match(rfs(new URL('../tools/dom-monitor.mjs',import.meta.url),'utf8'),/['--no-optional-locks','status','--porcelain']/);
console.log('dom-monitor ok');
