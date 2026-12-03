// DOM Turbo: delivery queue, cycle report and regression cache key (pure functions; no files touched).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate,next,setState} from '../tools/dev-queue.mjs';
import {cycles,tests,deliveries,render} from '../tools/cycle-report.mjs';
import {treeKey} from '../tools/regress.mjs';
const T=(id,prio,state='pendente',deps=[],x={})=>({id,title:id,prio,deps,state,accept:'a',risk:'r',rollback:'b',...x});
// the real queue is valid and its next task is not blocked
{const q=JSON.parse(readFileSync('docs/dev/queue.json','utf8'));assert.deepEqual(validate(q),[]);const n=next(q);assert.ok(!n||n.state!=='bloqueado')}
// selection: in-progress first, then priority with dependencies done; blocked never chosen
{const q={tasks:[T('a',1,'bloqueado',[],{blockedBy:'titular'}),T('b',2,'pendente',['c']),T('c',3),T('d',4)]};
 assert.equal(next(q).id,'c','b waits for its dependency');setState(q,'c','feito',{},'2026-12-03T10:00:00Z');assert.equal(next(q).id,'b');
 setState(q,'d','em-andamento');assert.equal(next(q).id,'d','finish what was started');
 const q2={tasks:[T('x',1,'pendente',['y']),T('y',2)]};assert.throws(()=>setState(q2,'x','feito'),/dependências pendentes/);
 assert.equal(next({tasks:[T('z',1,'bloqueado',[],{blockedBy:'x'})]}),null);}
// validation catches broken entries and dependency cycles
{const e=validate({tasks:[T('a',1,'pendente',['b']),T('b',1,'pendente',['a']),T('a',2),{id:'c',prio:1,state:'feito'},T('d',1,'bloqueado'),T('e',1,'pendente',['zz'])]});
 for(const re of [/ciclo/,/id repetido/,/c: falta accept/,/d: bloqueio sem motivo/,/dependência desconhecida zz/])assert.ok(e.some(x=>re.test(x)),String(re))}
// report: phases, active vs idle, errors, test cache hits, deliveries in the window
{const b=[{state:'executando',cycle:7,at:'2026-12-03T10:00:00Z'},{state:'testando',cycle:7,at:'2026-12-03T10:10:00Z'},{state:'erro',cycle:7,at:'2026-12-03T10:12:00Z'},{state:'concluido',cycle:7,at:'2026-12-03T10:15:00Z'},{state:'ocioso',cycle:7,at:'2026-12-03T10:30:00Z'},
  {state:'executando',cycle:6,at:'2026-12-03T09:00:00Z'},{state:'concluido',cycle:6,at:'2026-12-03T09:05:00Z'},{state:'executando',cycle:null,at:'2026-12-03T08:00:00Z'}];
 const cs=cycles(b,3);assert.deepEqual(cs.map(c=>c.cycle),[6,7]);const c7=cs[1];
 assert.equal(c7.activeMs,15*6e4);assert.equal(c7.idleMs,15*6e4);assert.deepEqual(c7.phases,{executando:6e5,testando:12e4,erro:18e4,concluido:9e5});assert.equal(c7.errors,1);
 assert.equal(cycles(b,1).length,1);
 const h=[{at:'2026-12-03T09:01:00Z',cache:'miss',ok:true,ms:13e4},{at:'2026-12-03T10:05:00Z',cache:'hit',ok:true,ms:0},{at:'2026-12-03T10:11:00Z',cache:'miss',ok:false,ms:5e4},{at:'2026-12-02T10:00:00Z',cache:'miss',ok:true,ms:1}];
 const t=tests(h,cs[0].from,c7.to);assert.deepEqual(t,{runs:3,hits:1,failures:1,testMs:18e4,avgMs:9e4});
 assert.deepEqual(deliveries({tasks:[T('p',1,'feito',[],{changedAt:'2026-12-03T10:14:00Z'}),T('q',1,'feito',[],{changedAt:'2026-12-01T00:00:00Z'}),T('r',1)]},cs[0].from,c7.to),['p']);
 const md=render({at:'X',cycles:cs,tests:t,delivered:['p'],mem:'5 GB'});assert.match(md,/indisponível/);assert.match(md,/\| 7 \|/);assert.match(md,/1 reaproveitadas/);}
// cache key: runtime and CI config invalidate; docs never do
{const f={'a.js':'1','docs/dev/queue.json':'{}','.github/workflows/x.yml':'a'},r=k=>f[k];const k=treeKey(Object.keys(f),r,'v26');
 assert.notEqual(treeKey(Object.keys(f),r,'v24'),k,'runtime');f['docs/dev/queue.json']='{"x":1}';assert.equal(treeKey(Object.keys(f),r,'v26'),k,'docs');
 f['.github/workflows/x.yml']='b';assert.notEqual(treeKey(Object.keys(f),r,'v26'),k,'CI config');}
console.log('dev-turbo ok');
