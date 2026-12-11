// Owner dashboard (2026-12-10): COUNTS only, read-only. No e-mail, nickname, user id or key is printed or written.
//   node tools/painel.mjs [--open-file <page.html>]
import {writeFileSync} from 'node:fs';
import {createSign} from 'node:crypto';
import {loadSa} from './logs-cleanup.mjs';
const b64=x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x)).toString('base64url');
async function token(sa,scope){const iat=Math.floor(Date.now()/1000),data=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:sa.client_email,scope,aud:'https://oauth2.googleapis.com/token',iat,exp:iat+3600});
 const jwt=data+'.'+createSign('RSA-SHA256').update(data).sign(sa.private_key).toString('base64url');
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt})});const j=await r.json();if(!j.access_token)throw new Error('token recusado');return j.access_token}
const call=async(url,tk,body)=>{const r=await fetch(url,{method:body?'POST':'GET',headers:{authorization:'Bearer '+tk,'content-type':'application/json'},body:body&&JSON.stringify(body)});if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(r.status+' '+String(e.error?.message||'').slice(0,160))}return r.json()};
const sa=loadSa(),P=sa.project_id,FS=`https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
const safe=async fn=>{try{return await fn()}catch(e){return {erro:e.message}}};
const db=await token(sa,'https://www.googleapis.com/auth/datastore');
const count=c=>safe(async()=>{const j=await call(FS+':runAggregationQuery',db,{structuredAggregationQuery:{structuredQuery:{from:[{collectionId:c}]},aggregations:[{alias:'n',count:{}}]}});return Number(j[0].result.aggregateFields.n.integerValue)});
const nicknames=await count('nicknames'),logs=await count('logs');
// what kind of problem, never whose
const errors=await safe(async()=>{const j=await call(FS+':runQuery',db,{structuredQuery:{from:[{collectionId:'logs'}],limit:300}}),m={};for(const d of j){const f=d.document?.fields;if(!f)continue;const k=(f.kind?.stringValue||'?')+' / '+(f.code?.stringValue||'?');m[k]=(m[k]||0)+Number(f.n?.integerValue||1)}return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,8)});
const users=await safe(async()=>Number((await call(`https://identitytoolkit.googleapis.com/v1/projects/${P}/accounts:query`,await token(sa,'https://www.googleapis.com/auth/identitytoolkit'),{returnUserInfo:false})).recordsCount||0));
const site=await safe(async()=>(await call('https://dom-manager-jogo.vercel.app/version.json')).v);
const show=x=>typeof x==='object'?'sem acesso':String(x);
console.log(JSON.stringify({cadastros:users,apelidos:nicknames,registrosDeErro:logs,erros:errors,siteNoAr:site}));
const out=process.argv[process.argv.indexOf('--open-file')+1];
if(process.argv.includes('--open-file')&&out){const card=(t,v,s)=>`<div class="c"><span>${t}</span><b>${v}</b><span>${s}</span></div>`;
 writeFileSync(out,`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>DOM - Painel</title><style>body{margin:0;padding:40px;background:#12040a;color:#fff;font:18px Segoe UI,sans-serif}h1{border-left:8px solid #ee2d47;padding-left:16px}.g{display:flex;flex-wrap:wrap;gap:18px}.c{padding:22px 30px;border:1px solid #ee2d4766;border-top:6px solid #ee2d47;border-radius:12px;min-width:220px}b{display:block;font-size:64px}span{color:#d8c9cc;font-size:16px}li{margin:6px 0}</style><h1>DOM &mdash; Painel</h1><p>Atualizado em ${new Date().toLocaleString('pt-BR')}</p><div class="g">${typeof users==='number'?card('Cadastros (Google)',users,'contas que entraram'):''}${card('Jogadores cadastrados',show(nicknames),'quem escolheu um apelido')}${card('Registros de erro',show(logs),'por conta e por dia')}${card('Site no ar',show(site),'versão publicada')}</div><h2>Erros mais frequentes</h2><ul>${Array.isArray(errors)&&errors.length?errors.map(([k,n])=>`<li>${k.replace(/[<>&]/g,'')}: ${n}</li>`).join(''):'<li>nenhum registrado</li>'}</ul>`)}
