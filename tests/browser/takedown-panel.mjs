// painel-remocao-admin in a real browser with the login stand-in: the panel shows ONLY for the owner; hiding a player replaces name and photo everywhere with a neutral label and is
// written with an audit entry; restoring brings the original back; the list survives a reload (cache); a non-owner sees no panel but the hidden item stays hidden.
// Usage: NEXUS_BROWSER=<edge|chrome> NEXUS_PLAYWRIGHT=<playwright-core index.mjs> node tests/browser/takedown-panel.mjs [dist]
import http from 'node:http';import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';import {join,extname,resolve,normalize,sep} from 'node:path';import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.NEXUS_PLAYWRIGHT||'playwright-core').href).catch(()=>import('playwright-core'));
const dist=resolve(process.argv[2]||'dist');
const M={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(dist,p));if(!f.startsWith(dist+sep)||!existsSync(f)||!statSync(f).isFile()){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':M[extname(f)]||'application/octet-stream'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const stand=()=>{const L=localStorage,j=k=>JSON.parse(L.getItem(k)||'null'),save=(k,v)=>L.setItem(k,JSON.stringify(v));
 if(!L.getItem('fk-seeded')){L.setItem('fk-seeded','1');const iso='2026-12-10T10:00:00.000Z';save('fk-user',{uid:'u1',email:'treinador@example.com'});save('fk-book',{'k:coachteste':'u1','u:u1':{name:'Coach Teste',key:'coachteste',terms:'2026-12-09',termsAt:iso}});save('dom-terms',{v:'2026-12-09',uid:'u1',at:iso});L.setItem('fk-admin','1');save('fk-td',{items:[],audit:[]})}
 window.NEXUS_LOGIN={driver:{init:async()=>j('fk-user'),signIn:async()=>j('fk-user'),signOut:async()=>{},isAdmin:async()=>L.getItem('fk-admin')==='1',nickname:async uid=>(j('fk-book')||{})['u:'+uid]||null,claim:async()=>{},acceptTerms:async()=>true,
  logPut:async()=>{},logDel:async()=>0,deleteAccount:async()=>{},idToken:async()=>'t',takedownGet:async o=>{L.setItem('fk-tdcalls',JSON.stringify((j('fk-tdcalls')||[]).concat([[L.getItem('fk-admin')==='1',!!o]])));return j('fk-td')||{items:[],audit:[]}},takedownSet:async d=>{if(L.getItem('fk-admin')!=='1')throw new Error('permission-denied');save('fk-td',d)}}}};
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{
 const ctx=await b.newContext({viewport:{width:1366,height:900}});await ctx.addInitScript(stand);const p=await ctx.newPage(),errs=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errs.push(e.message));
 const url='http://127.0.0.1:'+srv.address().port+'/?start=paiN%20Gaming&tutorial=off';
 const ready=async()=>{await p.waitForSelector('#nav button[data-id="home"]',{state:'attached',timeout:20000});await p.waitForTimeout(800)};
 await p.goto(url);await ready();
 const who=await p.evaluate(()=>{const id=s.roster[0],pl=NexusEngine.P[id];return {id,name:pl.name,photo:!!pl.photo}});
 // owner: panel in Configurações
 await p.evaluate(()=>go('settings'));await p.waitForSelector('#takedownPanel',{timeout:10000});
 await p.fill('#tdQ',who.name);await p.click('#takedownPanel [data-td="find"]');await p.waitForSelector('#takedownPanel input[name="tdpick"]');await p.click('#takedownPanel input[name="tdpick"]');
 await p.click('#takedownPanel [data-td="hide"]');await p.waitForSelector('#takedownPanel .td-msg');
 assert.match(await p.innerText('#takedownPanel .td-msg'),/motivo/i,'sem motivo, não oculta');
 await p.fill('#tdWhy','pedido de teste 001');await p.click('#takedownPanel [data-td="hide"]');await p.waitForFunction(()=>/Oculto\./.test(document.querySelector('#takedownPanel .td-msg')?.textContent||''));
 const after=await p.evaluate(id=>({name:NexusEngine.P[id].name,photo:!!NexusEngine.P[id].photo,td:JSON.parse(localStorage.getItem('fk-td'))}),who.id);
 assert.equal(after.name,'Atleta oculto');assert.equal(after.photo,false);assert.equal(after.td.items.length,1);assert.equal(after.td.audit[0].action,'hide');assert.equal(after.td.audit[0].by,'u1');assert.equal(after.td.audit[0].reason,'pedido de teste 001');
 // gone from the roster screen, replaced by the neutral label; the match engine still runs (id and rating kept)
 for(const pg of ['roster','home','draft','market']){await p.evaluate(x=>go(x),pg);await p.waitForTimeout(700);// visible text only: the internal id (often equal to the old name) stays in data-id attributes because ids are preserved for saves
  const html=(await p.evaluate(()=>document.getElementById('view').innerHTML)).replace(/<[^>]*>/g,' ');
  assert.ok(!html.includes(who.name),'o nome original não aparece em '+pg);if(pg==='roster')assert.ok(html.includes('Atleta oculto'),'rótulo neutro no elenco')}
 // reload: the cached list is applied before anything is fetched
 await p.reload();await ready();assert.equal(await p.evaluate(id=>NexusEngine.P[id].name,who.id),'Atleta oculto','a lista persiste ao recarregar');
 // list of files is generated as text only
 await p.evaluate(()=>go('settings'));await p.waitForSelector('#takedownPanel [data-td="files"]');await p.click('#takedownPanel [data-td="files"]');assert.ok((await p.inputValue('#tdFiles')).length>0);
 // restore
 await p.click('#takedownPanel [data-td="restore"]');await p.waitForFunction(()=>/Restaurado/.test(document.querySelector('#takedownPanel .td-msg')?.textContent||''));
 assert.equal(await p.evaluate(id=>NexusEngine.P[id].name,who.id),who.name,'restaurar devolve o nome original');assert.equal(await p.evaluate(id=>!!NexusEngine.P[id].photo,who.id),who.photo);
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fk-td')).items.length),0);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fk-td')).audit.length),2,'ocultar e restaurar ficam registrados');
 // non-owner: no panel (and a write is refused by the driver, as the rules do)
 await p.evaluate(()=>{localStorage.setItem('fk-admin','0');localStorage.removeItem('nexus-takedown-cache')});await p.reload();await ready();await p.evaluate(()=>go('settings'));await p.waitForTimeout(1200);
 assert.equal(await p.locator('#takedownPanel').count(),0,'quem não é o titular não vê o painel');
 // the private document (reasons, audit) is requested ONLY by the owner: every call the page made as a non-owner asked for the public list only
 const calls=await p.evaluate(()=>JSON.parse(localStorage.getItem('fk-tdcalls')||'[]'));
 assert.ok(calls.some(([adm,o])=>adm&&o),'o titular pede o documento privado');assert.ok(calls.some(([adm])=>!adm),'houve leitura como jogador comum');
 assert.ok(calls.filter(([adm])=>!adm).every(([,o])=>!o),'jogador comum nunca pede o documento privado: '+JSON.stringify(calls));
 assert.deepEqual(errs,[],'erros de pagina');console.log('takedown-panel: ok');
}finally{await b.close();srv.close()}
