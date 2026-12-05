// DOM Monitor 'Precisa de você': decision, reason, AI recommendation, options, impact, deadline only when it exists,
// and the receipt of the owner's answer; the answer route is loopback, JSON only, open items only.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../tools/dom-panel.mjs',import.meta.url),'utf8');
// owner's attention centre: every field shown, missing ones left as null (the panel writes "não informado"), the
// answer's receipt carried, and the POST route guarded (JSON only, open items only, short option)
{const {ownerItem}=await import('../tools/dom-panel.mjs');
 const full=ownerItem({id:'pi-gate',title:'t',needsOwner:{decidir:'Publicar a produção?',porque:'direitos de imagem',recomendacao:'aguardar orientação',opcoes:['Aguardar','Publicar sem imagens'],impacto:'a produção segue fechada',prazo:'20/12'}},{option:'Aguardar',at:'2026-12-05T06:00:00Z'});
 assert.deepEqual([full.ask,full.porque,full.recomendacao,full.opcoes.length,full.impacto,full.prazo,full.answer.option],['Publicar a produção?','direitos de imagem','aguardar orientação',2,'a produção segue fechada','20/12','Aguardar']);
 const plain=ownerItem({id:'x',title:'t',needsOwner:'Escolher o provedor'});assert.equal(plain.ask,'Escolher o provedor');
 assert.equal(plain.porque,null);assert.equal(plain.prazo,null,'no deadline invented');assert.deepEqual(plain.opcoes,[]);assert.equal(plain.answer,null);
 assert.match(src,/\/api\/owner\/answer'&&req\.method==='POST'/);assert.ok(src.includes('/^application\\/json/'),'JSON body only');
 assert.match(src,/t\.needsOwner&&!\['feito','substituido'\]\.includes\(t\.state\)\);if\(!t\|\|typeof b\.option!=='string'/,'only open items, option checked');
 console.log('dom-panel-owner ok: Precisa de você com decisão, motivo, recomendação, opções, impacto, prazo só se existir e recebimento')}
// plain-language layer: explanations are text only; state, who and blockers come from the queue; no explanation ->
// the task title; the real explain.json covers every active P1/P2 task of the queue
{const {building}=await import('../tools/dom-panel.mjs');
 const q=[{id:'a',prio:1,state:'em-andamento',title:'Título A',aiWorking:'Gemini: pesquisa'},{id:'b',prio:2,state:'bloqueado',title:'Título B',blockedBy:'servidor'},{id:'c',prio:1,state:'feito',title:'C'},{id:'d',prio:3,state:'em-andamento',title:'D'}];
 const B=building(q,{tasks:{a:{faz:'Faz A',porque:'Porque A',melhora:'Melhora A',estado:'inventado'}}});
 assert.deepEqual(B.map(b=>b.id),['a','b'],'only active P1/P2, running first');assert.equal(B[0].faz,'Faz A');assert.equal(B[0].estado,'em-andamento','state from the queue, never from the text');
 assert.equal(B[0].quem,'Gemini: pesquisa');assert.equal(B[1].faz,'Título B');assert.equal(B[1].porque,null);assert.equal(B[1].bloqueio,'servidor');assert.equal(B[1].quem,'Claude');
 const ex=JSON.parse(readFileSync(new URL('../docs/dev/explain.json',import.meta.url),'utf8')),Q=JSON.parse(readFileSync(new URL('../docs/dev/queue.json',import.meta.url),'utf8')).tasks;
 const miss=Q.filter(t=>t.prio<=2&&t.state==='em-andamento'&&!ex.tasks[t.id]).map(t=>t.id);assert.deepEqual(miss,[],'every active P1/P2 task has a plain explanation');
 for(const [re] of ex.events)new RegExp(re);
 console.log('dom-panel-owner ok: camada em linguagem comum (texto só explica; estado, responsável e bloqueio vêm da fila)')}
// loopback only (owner's decision 7440028996 removed the Tailscale access): a tailnet-looking request is refused
{const {hostOk}=await import('../tools/dom-panel.mjs');const rq=(host,login)=>({headers:{host,...(login?{'tailscale-user-login':login}:{})}});
 assert.equal(hostOk(rq('127.0.0.1:47620'),47620),true,'loopback');assert.equal(hostOk(rq('localhost:47620'),47620),true);
 assert.equal(hostOk(rq('pc.tail1234.ts.net','dono@exemplo'),47620),false,'tailnet host refused');assert.equal(hostOk(rq('evil.com'),47620),false);
 assert.doesNotMatch(src,/tailnetWho|tailscale-user-login|tailnet-access/,'no tailnet code left');assert.match(src,/\/api\/brief/);
 console.log('dom-panel-owner ok: painel só aceita este PC; acesso pelo Tailscale removido')}
{const {alertLog}=await import('../tools/dom-panel.mjs');
 const j=[{at:'t1',level:'info',msg:'tudo ok'},{at:'t2',level:'erro',msg:'CI falhou'},{at:'t3',level:'aviso',msg:'memória baixa'}].map(e=>JSON.stringify(e)).join('\n')+'\nlixo';
 const o=alertLog(j,{incidents:{atuais:[{erro:'build lento',estado:'investigando'}]},owner:[{ask:'Ativar Serve?'}]});
 assert.ok(!o.includes('tudo ok'),'info is not an alert');for(const k of ['[erro] CI falhou','[aviso] memória baixa','[incidente] build lento','[precisa do titular] Ativar Serve?'])assert.ok(o.includes(k),k);
 assert.equal(alertLog('',{}),'sem alertas\n');console.log('dom-panel-owner ok: alert.log só com problemas reais')}
// a malformed path ('//') is refused with 400 and the server stays up (it crashed once from the tailnet)
{const {spawn}=await import('node:child_process');const http=await import('node:http');const port=47690+Math.floor(Math.random()*50);
 const c=spawn(process.execPath,[new URL('../tools/dom-panel.mjs',import.meta.url).pathname.replace(/^\/(\w:)/,'$1'),'--no-open'],{env:{...process.env,DOM_PANEL_PORT:String(port)},stdio:'ignore'});
 const get=p=>new Promise(r=>{const q=http.request({host:'127.0.0.1',port,path:p,headers:{host:'127.0.0.1:'+port}},s=>{s.resume();r(s.statusCode)});q.on('error',()=>r(0));q.end()});
 try{let up=0;for(let i=0;i<50&&!up;i++){await new Promise(r=>setTimeout(r,200));up=await get('/manifest.webmanifest')}
  assert.equal(up,200,'panel up');assert.equal(await get('//'),400,'malformed path refused');assert.equal(await get('/manifest.webmanifest'),200,'still up after it')}
 finally{c.kill()}console.log('dom-panel-owner ok: caminho malformado recusado sem derrubar o servidor')}
// /api/muse: one request with the plain brief and the alert lines (Muse is relayed; fewer round trips)
{const {spawn}=await import('node:child_process');const http=await import('node:http');const port=47740+Math.floor(Math.random()*40);
 const c=spawn(process.execPath,[new URL('../tools/dom-panel.mjs',import.meta.url).pathname.replace(/^\/(\w:)/,'$1'),'--no-open'],{env:{...process.env,DOM_PANEL_PORT:String(port)},stdio:'ignore'});
 const get=p=>new Promise(r=>{const q=http.request({host:'127.0.0.1',port,path:p,headers:{host:'127.0.0.1:'+port}},s=>{let d='';s.on('data',x=>d+=x);s.on('end',()=>r({status:s.statusCode,body:d}))});q.on('error',()=>r({status:0}));q.end()});
 try{let r={status:0};for(let i=0;i<50&&r.status!==200;i++){await new Promise(z=>setTimeout(z,200));r=await get('/api/muse')}
  assert.equal(r.status,200);const j=JSON.parse(r.body);assert.ok(j.at&&Array.isArray(j.precisaDeVoce)&&Array.isArray(j.alertas)&&Array.isArray(j.construindo),'brief + alerts in one answer');
  assert.equal(j.rotas.alertas,'/api/alert.log');assert.ok(!/\b100\.\d+\.\d+\.\d+\b|ts\.net/.test(r.body),'no tailnet address in the answer')}
 finally{c.kill()}console.log('dom-panel-owner ok: /api/muse entrega resumo e alertas numa só consulta')}
// the keeper log is bounded
{const {appendCapped}=await import('../tools/dom-panel-keeper.mjs');const os=await import('node:os'),fs=await import('node:fs'),path=await import('node:path');
 const f=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'kl-')),'k.log');for(let i=0;i<400;i++)appendCapped(f,'linha '+i+' '+'x'.repeat(40),4096);
 const t=fs.readFileSync(f,'utf8');assert.ok(t.length<=4096+60,'bounded: '+t.length);assert.match(t,/linha 399 /);assert.match(t,/^linha \d+ /,'starts at a whole line');
 console.log('dom-panel-owner ok: log do guardião limitado')}
