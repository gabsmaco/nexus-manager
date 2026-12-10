// Private diagnostics (02-MSG-076): nothing leaves without login or when switched off; messages are cleaned; repeated errors become one
// counter; writes are capped; sign-in failures keep only the code. Plus a static check of the Firestore rules and of the privacy panel.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../ui-logs.js',import.meta.url),'utf8');
function boot({login=true,off=false,accepted=true,user={uid:'u1'}}={}){
 const store=new Map(off?[['dom-logs-off','1']]:[]),puts=[],dels=[],prunes=[],listeners={};
 const ctx={console,Date,Math,JSON,Promise,Object,String,Array,setTimeout:()=>0,clearTimeout(){},
  localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
  performance:{getEntriesByType:()=>[]},MutationObserver:class{observe(){}},
  document:{readyState:'complete',getElementById:()=>null,querySelector:()=>null,addEventListener:(t,f)=>{(listeners[t]=listeners[t]||[]).push(f)},visibilityState:'visible'},
  addEventListener:(t,f)=>{(listeners['w'+t]=listeners['w'+t]||[]).push(f)}};
 ctx.window=ctx;if(login)ctx.NEXUS_LOGIN={};
 ctx.NexusLogin={accepted:()=>accepted};
 ctx.NexusAuth={user:()=>user,init:async()=>user,LOG_KINDS:['career-start','pack-open','load','err0','err1','err2','err3','err4','err5','err6','err7','savefail'],
  logPut:async(id,d)=>{puts.push([id,d])},logDel:async u=>{dels.push(u);return 0},logPrune:async u=>{prunes.push(u);return 0}};
 vm.createContext(ctx);vm.runInContext(src,ctx);return {ctx,puts,dels,prunes,store,listeners,L:ctx.NexusLog};
}
// 1. no login build: nothing is queued, nothing is sent
{const t=boot({login:false});t.L.event('career-start');assert.equal(t.L.pending(),0);assert.equal(await t.L.flush(),0);assert.equal(t.puts.length,0)}
// 2. switched off by the player: same
{const t=boot({off:true});t.L.event('career-start');assert.equal(t.L.pending(),0);assert.equal(t.puts.length,0)}
// 3. login on: three equal events are one document with n=3; the id carries the account, the day and the kind
{const t=boot();t.L.event('career-start');t.L.event('career-start');t.L.event('career-start');assert.equal(t.L.pending(),1);
 assert.equal(await t.L.flush(),1);assert.equal(t.puts.length,1);const [id,d]=t.puts[0];
 assert.equal(id,'u1__'+t.L._t.day()+'__career-start');assert.equal(d.n,3);assert.equal(d.uid,'u1');assert.equal(d.kind,'career-start');
 assert.deepEqual(Object.keys(d).sort(),['code','d','exp','kind','n','uid','v']);
 assert.ok(d.exp instanceof Date&&d.exp.getTime()>Date.now()+29*864e5&&d.exp.getTime()<Date.now()+31*864e5,'expira em ~30 dias');
 t.L.event('career-start');await t.L.flush();assert.equal(t.puts[1][1].n,4,'o contador do dia continua somando')}
// 4. kinds the rules do not know are dropped, not sent
{const t=boot();t.L.event('invented-kind');assert.equal(await t.L.flush(),0);assert.equal(t.puts.length,0)}
// 5. messages are cleaned of addresses, paths, e-mails and long numbers, and shortened
{const c=boot().L._t.clean;assert.equal(c('falhou em https://x.com/a?b=1 por a.b@mail.com C:\\Users\\bob\\save.json 1234567'),'falhou em <url> por <email> <path> #');
 assert.ok(c('x'.repeat(500)).length<=80);assert.equal(c(null),'')}
// 6. a script error is bucketed into one of err0..err7 and carries the cleaned text only
{const t=boot();t.listeners.werror[0]({message:'TypeError: x is undefined em C:\\Users\\bob\\app.js'});assert.equal(t.L.pending(),1);await t.L.flush();
 const [id,d]=t.puts[0];assert.match(d.kind,/^err[0-7]$/);assert.doesNotMatch(d.code,/bob|Users/)}
// 7. at most MAXW writes per visit
{const t=boot();for(let i=0;i<60;i++){t.L.event('career-start');await t.L.flush()}assert.ok(t.puts.length<=t.L._t.MAXW,'limite por visita: '+t.puts.length)}
// 8. clicks map to key actions only; other buttons record nothing
{const t=boot(),clk=t.listeners.click[0];const mk=a=>({target:{closest:()=>({dataset:{a}})}});clk(mk('ncgo'));clk(mk('qualquer'));assert.equal(t.L.pending(),1);
 await t.L.flush();assert.equal(t.puts[0][1].kind,'career-start')}
// 9. NOTHING is queued or sent before the player accepted the terms, not even errors and clicks
{const t=boot({accepted:false});t.L.event('career-start');t.listeners.werror[0]({message:'falha qualquer'});t.listeners.click[0]({target:{closest:()=>({dataset:{a:'ncgo'}})}});
 assert.equal(t.L.enabled(),false);assert.equal(t.L.pending(),0,'nada na fila antes do aceite');assert.equal(await t.L.flush(),0);assert.equal(t.puts.length,0);assert.equal(t.prunes.length,0)}
// 9b. the 30-day cleanup runs once per day per device (own expired documents), after the first flush
{const t=boot();t.L.event('career-start');await t.L.flush();t.L.event('career-start');await t.L.flush();assert.equal(t.prunes.length,1,'limpeza uma vez por dia');assert.equal(t.prunes[0],'u1')}
// 10. rules: own docs only, strict fields, TTL bound, owner read; the catch-all stays last; nothing personal anywhere
const rules=readFileSync(new URL('../firebase/firestore.rules',import.meta.url),'utf8');
assert.match(rules,/match \/logs\/\{id\}/);assert.ok(rules.indexOf('/logs/')<rules.indexOf('{document=**}'));
assert.match(rules,/hasOnly\(\['uid', 'v', 'kind', 'code', 'n', 'd', 'exp'\]\)/);
assert.match(rules,/id == request\.auth\.uid \+ '__' \+ request\.resource\.data\.d \+ '__' \+ request\.resource\.data\.kind/);
assert.match(rules,/exp <= request\.time \+ duration\.value\(31, 'd'\)/);
assert.match(rules,/allow delete: if request\.auth != null && resource\.data\.uid == request\.auth\.uid;/,'apagar: só o dono do registro; a limpeza geral é o script local (Admin, ignora regras)');
// terms: the log write needs the accepted version on users/<uid>; the same version everywhere
assert.match(rules,/get\(\/databases\/\$\(database\)\/documents\/users\/\$\(request\.auth\.uid\)\)\.data\.terms == '2026-12-09'/);
assert.match(rules,/hasOnly\(\['name', 'key', 'terms', 'termsAt'\]\)/);
const login=readFileSync(new URL('../ui-login.js',import.meta.url),'utf8');assert.match(login,/TERMS='2026-12-09'/);assert.match(login,/Aceitar e continuar/);assert.match(login,/Ao continuar, você aceita os/);
const page=readFileSync(new URL('../privacidade.html',import.meta.url),'utf8');assert.match(page,/<b id="ver">2026-12-09<\/b>/);
for(const w of [/30 dias/,/Apagar conta e dados de login/,/O que o jogo coleta/,/conteúdo do seu save/])assert.match(page,w);
assert.match(readFileSync(new URL('../nexus-auth.js',import.meta.url),'utf8'),/async acceptTerms\(uid,terms,at\)/);
assert.match(readFileSync(new URL('../build.mjs',import.meta.url),'utf8'),/"privacidade\.html"/);
assert.match(rules,/exists\(\/databases\/\$\(database\)\/documents\/admins\/\$\(request\.auth\.uid\)\)/);
// 11. the privacy panel says what is and is not recorded, and offers off + delete
assert.match(src,/Nunca registra senha, e-mail, apelido, o conteúdo do seu save/);assert.match(src,/id="logsOn"/);assert.match(src,/Apagar meus registros agora/);
for(const f of ['../ui-logs.js','../firebase/firestore.rules','../nexus-auth.js'])assert.doesNotMatch(readFileSync(new URL(f,import.meta.url),'utf8'),/@gmail|@hotmail|@outlook/i,f);
// 12. wired in the page and in the build list
assert.match(readFileSync(new URL('../index.html',import.meta.url),'utf8'),/ui-logs\.js/);assert.match(readFileSync(new URL('../build.mjs',import.meta.url),'utf8'),/"ui-logs\.js"/);
console.log('logs: ok');
