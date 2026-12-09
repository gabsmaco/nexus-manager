// Local 30-day cleanup of the private diagnostics log (02-MSG-076). Runs on the owner's PC from the Windows Task Scheduler; never part of the game build.
// It deletes every logs/* document whose "exp" is in the past, for ALL accounts, using a Google service account (ignores the Firestore rules).
// No npm package: service-account JWT (RS256) + the Firestore REST API, only node:crypto and fetch.
//
// Credential: a service-account JSON kept OUTSIDE the repository and OUTSIDE Drive. Default %USERPROFILE%\.dom-secrets\firestore-logs-sa.json,
// or the path in DOM_LOGS_SA. The key, the service-account e-mail, user ids and log contents are never printed or stored by this script.
//   node tools/logs-cleanup.mjs            delete expired logs
//   node tools/logs-cleanup.mjs --dry      only count the first batch, delete nothing
//   node tools/logs-cleanup.mjs --check    verify the credential and the token, touch no data
// Exit code: 0 ok, 1 error, 2 no credential (nothing done).
import {createSign} from 'node:crypto';
import {readFileSync,existsSync,appendFileSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {homedir} from 'node:os';
import {pathToFileURL} from 'node:url';

export const SCOPE='https://www.googleapis.com/auth/datastore';
export const defaultSaPath=()=>process.env.DOM_LOGS_SA||join(homedir(),'.dom-secrets','firestore-logs-sa.json');
const b64u=b=>Buffer.from(b).toString('base64').replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const fail=(code,msg)=>Object.assign(new Error(msg),{code});

export function loadSa(path=defaultSaPath()){
 if(!existsSync(path))throw fail('NO_SA','Credencial não encontrada. Gere a chave da conta de serviço e guarde fora do repositório e do Drive.');
 let sa;try{sa=JSON.parse(readFileSync(path,'utf8'))}catch(e){throw fail('BAD_SA','O arquivo da credencial não é um JSON válido.')}
 for(const k of ['client_email','private_key','project_id'])if(typeof sa[k]!=='string'||!sa[k])throw fail('BAD_SA','Credencial sem o campo '+k+'.');
 return sa;
}
export function makeJwt(sa,now=Date.now()){
 const iat=Math.floor(now/1000),h=b64u(JSON.stringify({alg:'RS256',typ:'JWT'})),
  c=b64u(JSON.stringify({iss:sa.client_email,scope:SCOPE,aud:sa.token_uri||'https://oauth2.googleapis.com/token',iat,exp:iat+3600}));
 const s=createSign('RSA-SHA256');s.update(h+'.'+c);return h+'.'+c+'.'+b64u(s.sign(sa.private_key));
}
export async function getToken(sa,{fetch=globalThis.fetch,now=Date.now()}={}){
 const r=await fetch(sa.token_uri||'https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},
  body:'grant_type='+encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')+'&assertion='+makeJwt(sa,now)});
 if(!r.ok)throw fail('TOKEN','Google recusou a credencial (HTTP '+r.status+').');
 const j=await r.json();if(!j.access_token)throw fail('TOKEN','Resposta sem token.');return j.access_token;
}
const base=p=>'https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(p)+'/databases/(default)/documents';
async function post(url,token,body,fetch){
 const r=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)});
 if(!r.ok)throw fail('HTTP','Firestore respondeu HTTP '+r.status+'.');return r.json();
}
// names of up to `limit` expired documents (names only: no content is read)
export async function listExpired(project,token,{fetch=globalThis.fetch,now=Date.now(),limit=400}={}){
 const rows=await post(base(project)+':runQuery',token,{structuredQuery:{from:[{collectionId:'logs'}],
  where:{fieldFilter:{field:{fieldPath:'exp'},op:'LESS_THAN',value:{timestampValue:new Date(now).toISOString()}}},
  select:{fields:[{fieldPath:'__name__'}]},limit}},fetch);
 return (Array.isArray(rows)?rows:[]).filter(x=>x&&x.document&&x.document.name).map(x=>x.document.name);
}
export async function deleteDocs(project,token,names,{fetch=globalThis.fetch}={}){
 for(let i=0;i<names.length;i+=400)await post(base(project)+':commit',token,{writes:names.slice(i,i+400).map(n=>({delete:n}))},fetch);
 return names.length;
}
export async function cleanup({sa,fetch=globalThis.fetch,now=Date.now(),dry=false,maxRounds=50}={}){
 const token=await getToken(sa,{fetch,now});let removed=0,rounds=0;
 for(;rounds<maxRounds;){
  const names=await listExpired(sa.project_id,token,{fetch,now});rounds++;
  if(dry)return {dry:true,expiredInFirstBatch:names.length,removed:0,rounds};
  if(!names.length)break;
  removed+=await deleteDocs(sa.project_id,token,names,{fetch});
  if(names.length<400)break;
 }
 return {dry:false,removed,rounds};
}
async function main(){
 const a=process.argv.slice(2),stamp=new Date().toISOString();
 let sa;try{sa=loadSa()}catch(e){console.log(e.message);return e.code==='NO_SA'?2:1}
 try{
  if(a.includes('--check')){await getToken(sa);console.log('Credencial ok: o Google aceitou o token. Nada foi lido nem apagado.');return 0}
  const r=await cleanup({sa,dry:a.includes('--dry')});
  const line=stamp+' '+(r.dry?'dry: '+r.expiredInFirstBatch+' vencidos no 1º lote':'apagados '+r.removed+' em '+r.rounds+' rodada(s)');
  console.log(line);
  try{const f=join(dirname(defaultSaPath()),'logs-cleanup.log');mkdirSync(dirname(f),{recursive:true});appendFileSync(f,line+'\n')}catch(e){}
  return 0;
 }catch(e){console.log('Falhou: '+(e.code||'erro')+' · '+e.message);return 1}
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)process.exitCode=await main();
