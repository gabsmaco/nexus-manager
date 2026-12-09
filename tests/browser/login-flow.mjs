// Sign-in flow in a real browser with a stand-in for Google/Firebase (the real popup cannot be automated):
// gate on first open (page inert behind it) -> popup blocked message -> Entrar com Google -> nickname step
// (too short, offensive, taken by someone else, valid) -> career selector -> reload keeps the session -> Configurações
// shows the account card on top -> Sair brings the gate back -> login service down shows a retry message.
// The stand-in is injected by this test only (window.NEXUS_LOGIN.driver); shipped builds carry no simulated mode.
// Usage: NEXUS_BROWSER=<edge|chrome> NEXUS_PLAYWRIGHT=<playwright-core index.mjs> node tests/browser/login-flow.mjs [dist]
import http from 'node:http';import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';import {join,extname,resolve,normalize,sep} from 'node:path';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||'playwright-core').href).catch(()=>import('playwright-core'));
const dist=resolve(process.argv[2]||'dist');
const M={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(dist+sep)||!existsSync(f)||!statSync(f).isFile()){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':M[extname(f)]||'application/octet-stream'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const stand=()=>{
 const L=localStorage,book=()=>JSON.parse(L.getItem('fk-book')||'{}'),save=b=>L.setItem('fk-book',JSON.stringify(b));
 if(!L.getItem('fk-book'))save({'k:coachmazu':'someone-else'});
 const code=c=>Object.assign(new Error(c),{code:c});
 window.NEXUS_LOGIN={driver:{
  init:async()=>{if(L.getItem('fk-down'))throw code('down');const u=L.getItem('fk-user');return u?JSON.parse(u):null},
  signIn:async()=>{if(L.getItem('fk-block'))throw code('auth/popup-blocked');const u={uid:'u1',email:'treinador@example.com'};L.setItem('fk-user',JSON.stringify(u));return u},
  signOut:async()=>{L.removeItem('fk-user')},
  isAdmin:async()=>L.getItem('fk-admin')==='1',
  nickname:async uid=>book()['u:'+uid]||null,
  claim:async(uid,name,key,t)=>{const b=book();if(b['k:'+key]&&b['k:'+key]!==uid)throw code('nick-taken');b['k:'+key]=uid;const prev=b['u:'+uid]||{};const tt=t&&t.terms?t:prev;b['u:'+uid]={name,key,terms:tt.terms||'',termsAt:tt.termsAt||''};save(b)},
  // like the real driver: never creates a profile (rules need name+key on every write); counts calls so the test can see them
  acceptTerms:async(uid,terms,at)=>{L.setItem('fk-accept-calls',String(Number(L.getItem('fk-accept-calls')||0)+1));const b=book();if(!b['u:'+uid])return false;b['u:'+uid]={...b['u:'+uid],terms,termsAt:at};save(b);return true},
  logPut:async(id,d)=>{const a=JSON.parse(L.getItem('fk-logs')||'{}');a[id]=d;L.setItem('fk-logs',JSON.stringify(a))},
  logDel:async u=>{const a=JSON.parse(L.getItem('fk-logs')||'{}');let n=0;for(const k of Object.keys(a))if(a[k].uid===u){delete a[k];n++}L.setItem('fk-logs',JSON.stringify(a));return n},
  deleteAccount:async()=>{L.removeItem('fk-user')},idToken:async()=>'t'}};
};
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(stand);const url='http://127.0.0.1:'+srv.address().port+'/';
 const txt=sel=>p.locator(sel).first().innerText();
 const shot=n=>process.env.NEXUS_SHOTS?p.screenshot({path:join(process.env.NEXUS_SHOTS,n+'.png')}):null;
 // 1. first open: gate, page inert behind it
 await p.goto(url);await p.waitForSelector('#loginGate [data-lg="google"]');
 await shot('1-entrar');assert.match(await txt('#loginGate'),/Entre para jogar/);assert.match(await txt('#loginGate'),/sem afiliação com a Riot/);
 assert.equal(await p.evaluate(()=>document.querySelector('main').inert),true,'page is inert behind the gate');
 // 2. popup blocked: clear message, button available again
 await p.evaluate(()=>localStorage.setItem('fk-block','1'));await p.click('[data-lg="google"]');
 await p.waitForFunction(()=>/bloqueou a janela/.test(document.getElementById('loginGate').innerText));
 await p.evaluate(()=>localStorage.removeItem('fk-block'));
 // 3. sign in -> nickname step; invalid and taken nicknames are refused inline
 await p.click('[data-lg="google"]');
 // 3a. first sign-in: terms screen BEFORE the nickname; nothing is logged until "Aceitar e continuar"
 await p.waitForSelector('[data-lg="accept"]');assert.match(await txt('#loginGate'),/Ao continuar, você aceita os Termos e a Política de Privacidade/);
 assert.equal(await p.locator('#loginGate a[href="privacidade.html"][target="_blank"]').count(),1,'link para a página curta');
 assert.equal(await p.evaluate(()=>window.NexusLog&&window.NexusLog.enabled()),false,'logs desligados antes do aceite');
 await p.evaluate(()=>{window.NexusLog.event('career-start');return window.NexusLog.flush()});
 assert.equal(await p.evaluate(()=>localStorage.getItem('fk-logs')),null,'nada gravado antes do aceite');
 assert.equal(await p.locator('#lgNick').count(),0,'o apelido só vem depois do aceite');
 await shot('1b-termos');await p.click('[data-lg="accept"]');await p.waitForSelector('#lgNick');
 const tk=await p.evaluate(()=>JSON.parse(localStorage.getItem('dom-terms')));assert.equal(tk.v,'2026-12-09');assert.equal(tk.uid,'u1');assert.match(tk.at,/^\d{4}-\d\d-\d\dT/);
 assert.equal(await p.evaluate(()=>localStorage.getItem('fk-accept-calls')),null,'jogador NOVO: o aceite não é gravado sozinho antes do apelido (as regras exigem name+key)');
 assert.match(await txt('#loginGate'),/Como você quer ser chamado/);
 for(const [v,re] of [['ab',/pelo menos 3 caracteres/],['merda10',/não é permitido/],['Coach.Mazu',/não está disponível/]]){
  await p.fill('#lgNickIn',v);await p.click('#lgNick button[type="submit"]');
  await p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#loginGate .lgn-err').innerText),re.source);
 }
 // 4. valid nickname -> gate closes -> career selector (no club, money or career before this point)
 await shot('2-apelido');await p.fill('#lgNickIn','Coach Lume');await p.click('#lgNick button[type="submit"]');
 await p.waitForSelector('.nc-pick');assert.equal(await p.locator('#loginGate').count(),0);
 assert.equal(await p.evaluate(()=>document.querySelector('main').inert),false);
 const acc=await p.evaluate(()=>JSON.parse(localStorage.getItem('dom-account')));
 assert.equal(acc.name,'Coach Lume');assert.equal(acc.uid,'u1');assert.equal(acc.verified,true);
 // 5. reload keeps the session: no gate, no nickname question
 await p.reload();await p.waitForSelector('.nc-pick');assert.equal(await p.locator('#loginGate').count(),0);
 // 6. start a career, then the account card sits on top of Configurações
 await p.selectOption('#ncregion','Brazil');await p.click('[data-a="ncteam"][data-id="paiN Gaming"]');await p.click('[data-a="ncgo"]');
 await p.waitForFunction(()=>!document.querySelector('.nc-pick')&&typeof s!=='undefined'&&s.team);
 await p.click('#nav button[data-id="settings"]');await p.waitForSelector('#accCard');
 assert.equal(await p.evaluate(()=>document.querySelector('#view > section.panel').id),'accCard','account card is the first panel');
 await shot('3-conta');assert.match(await txt('#accCard'),/Coach Lume/);assert.match(await txt('#accCard'),/treinador@example\.com/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true,'no horizontal overflow');
 // 6b. owner-only Sandbox (02-MSG-074): hidden for a regular account, shown for the account marked as owner
 const sbHidden=()=>p.evaluate(()=>{const e=document.getElementById('sandbox');return !!e&&(e.closest('label')||e.parentElement).hidden&&e.disabled});
 await p.waitForFunction(()=>{const e=document.getElementById('sandbox');return !!e&&(e.closest('label')||e.parentElement).hidden},null,{timeout:6000});
 assert.equal(await sbHidden(),true,'Sandbox is hidden for a regular account');
 await p.evaluate(()=>localStorage.setItem('fk-admin','1'));await p.reload();await p.waitForSelector('#nav button[data-id="settings"]');
 await p.click('#nav button[data-id="settings"]');await p.waitForSelector('#sandbox',{state:'attached'});
 await p.waitForFunction(()=>{const e=document.getElementById('sandbox');return !!e&&!(e.closest('label')||e.parentElement).hidden&&!e.disabled},null,{timeout:6000});
 await p.evaluate(()=>localStorage.removeItem('fk-admin'));
 // 6c. private diagnostics (02-MSG-076): panel present with login, key actions reach the log as counters, off switch stops, delete clears
 await p.waitForSelector('#logsPanel',{timeout:6000});await p.evaluate(()=>document.querySelectorAll('.org-closed>.org-h').forEach(h=>h.click()));assert.match(await txt('#logsPanel'),/Nunca registra senha, e-mail, apelido/);
 await p.evaluate(()=>window.NexusLog.event('career-start'));await p.evaluate(()=>window.NexusLog.flush());
 const logs=await p.evaluate(()=>JSON.parse(localStorage.getItem('fk-logs')||'{}'));const ks=Object.keys(logs);
 assert.ok(ks.some(k=>/^u1__\d{8}__career-start$/.test(k)),'career-start counter written: '+ks.join(','));
 assert.doesNotMatch(JSON.stringify(logs),/treinador@|Coach Lume/,'no e-mail or nickname in the log');
 await p.uncheck('#logsOn');await p.evaluate(()=>localStorage.removeItem('fk-logs'));
 await p.evaluate(()=>window.NexusLog.event('pack-open'));await p.evaluate(()=>window.NexusLog.flush());
 assert.equal(await p.evaluate(()=>localStorage.getItem('fk-logs')),null,'nothing sent when switched off');
 await p.check('#logsOn');await p.evaluate(()=>{window.NexusLog.event('pack-open');return window.NexusLog.flush()});
 assert.ok(await p.evaluate(()=>/pack-open/.test(localStorage.getItem('fk-logs')||'')),'sends again after switching back on');
 await p.click('#logsPanel [data-lg2="del"]');await p.waitForFunction(()=>/foram apagados/.test(document.getElementById('logsMsg').textContent),null,{timeout:6000});
 assert.equal(await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('fk-logs')||'{}')).length),0,'delete clears the account logs');
 await p.check('#logsOn');
 // 7. Sair -> gate again; the career is kept on the device
 await p.click('#accCard [data-lg="signout"]');await p.waitForSelector('#loginGate [data-lg="google"]');
 assert.equal(await p.evaluate(()=>!!localStorage.getItem(store)),true,'the save is kept');
 // 7b. same account signs in again: the accepted version is remembered, so no terms screen and no nickname question
 await p.click('[data-lg="google"]');await p.waitForFunction(()=>!document.getElementById('loginGate'),null,{timeout:8000});
 // 7c. an account with a nickname but no acceptance on record (older account): terms screen, then straight in
 await p.evaluate(()=>{localStorage.removeItem('dom-terms');const b=JSON.parse(localStorage.getItem('fk-book'));b['u:u1'].terms='';b['u:u1'].termsAt='';localStorage.setItem('fk-book',JSON.stringify(b))});
 await p.reload();await p.waitForSelector('[data-lg="accept"]');assert.equal(await p.locator('#lgNick').count(),0,'não pergunta o apelido de novo');
 await p.click('[data-lg="accept"]');await p.waitForFunction(()=>!document.getElementById('loginGate'),null,{timeout:8000});
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fk-book'))['u:u1'].terms),'2026-12-09','aceite gravado na conta existente');
 assert.equal(await p.evaluate(()=>localStorage.getItem('fk-accept-calls')),'1','jogador ANTIGO: uma gravação do aceite, no perfil que já existe');
 // 8. login service down on a device that never signed in: retry message, not a blank page
 await p.evaluate(()=>{localStorage.setItem('fk-down','1');localStorage.removeItem('dom-account')});await p.reload();
 await p.waitForFunction(()=>/Não foi possível falar com o login/.test(document.getElementById('loginGate')?.innerText||''));
 assert.deepEqual(errs,[]);
 console.log('login-flow: ok');
}finally{await b.close();srv.close()}
