// Token-free Notion worker: markdown -> one container block (<=2 levels), replace = append new + delete old,
// backoff honours Retry-After on 429, unchanged content is not rewritten, no credential -> dry run. Fake API, no network.
import assert from 'node:assert/strict';
import {toBlocks,rich,call,replaceBody,syncOnce} from '../tools/notion-sync.mjs';

const md='<callout icon="🟢" color="green_bg">\n**Espelho**, leitura 12:28 (agora).\n</callout>\n\n## Precisa de você?\n\n- **Pergunta?**\n\t- Opção: A\n\n---\n\ntexto \\~1 h';
const [c]=toBlocks(md);assert.equal(c.type,'callout');assert.equal(c.callout.rich_text[0].annotations.bold,true);
const kinds=c.callout.children.map(b=>b.type);assert.deepEqual(kinds,['heading_2','bulleted_list_item','bulleted_list_item','divider','paragraph']);
assert.ok(c.callout.children.every(b=>!b[b.type].children),'no third level');
assert.equal(c.callout.children[2].bulleted_list_item.rich_text[0].text.content,'· Opção: A');
assert.equal(rich('a \\~1 h')[0].text.content,'a ~1 h','escapes removed');assert.equal(rich('x'.repeat(4000)).length,3,'long text split under 2000');

// fake Notion
function fake({fail429=0}={}){const calls=[];let n429=fail429;const kids=[{id:'old1'}];
 const f=async(url,o)=>{calls.push(o.method+' '+url.replace('https://api.notion.com/v1',''));assert.match(o.headers.authorization,/^Bearer ntn_/);
  if(n429>0){n429--;return {ok:false,status:429,headers:{get:()=> '0'},json:async()=>({})}}
  if(o.method==='GET')return {ok:true,status:200,json:async()=>({results:kids})};return {ok:true,status:200,json:async()=>({})}};
 return {f,calls}}
{const {f,calls}=fake();const n=await replaceBody(f,'ntn_'+'x'.repeat(30),'PG',toBlocks(md));assert.equal(n,1);
 assert.deepEqual(calls,['GET /blocks/PG/children?page_size=100','PATCH /blocks/PG/children','DELETE /blocks/old1'],'append first, then delete old: never an empty page');}
{const {f,calls}=fake({fail429:2});const slept=[];await call(f,'ntn_'+'x'.repeat(30),'GET','/x',null,{sleep:async ms=>slept.push(ms)});
 assert.equal(calls.length,3);assert.equal(slept.length,2,'retried after 429');}
{const f=async()=>({ok:false,status:401,headers:{get:()=>null},json:async()=>({})});await assert.rejects(call(f,'ntn_'+'x'.repeat(30),'GET','/x',null,{sleep:async()=>{}}),/401/,'auth errors are not retried');}

// syncOnce: dry without credential; written once; unchanged not rewritten
const st={now:new Date().toISOString(),status:{label:'X'},owner:[]};let saved={};const save=s=>{saved=s};
assert.equal(await syncOnce({tk:null,state:{},get:async()=>st,save}),'seco');assert.equal(saved.dry,true);
{const {f,calls}=fake();assert.equal(await syncOnce({fetchImpl:f,tk:'ntn_'+'x'.repeat(30),state:{},get:async()=>st,save}),'escrito');assert.equal(calls.length,3);
 const again=fake();assert.equal(await syncOnce({fetchImpl:again.f,tk:'ntn_'+'x'.repeat(30),state:saved,get:async()=>st,save}),'sem-mudança');assert.equal(again.calls.length,0,'no API call when nothing changed');}
assert.equal(await syncOnce({tk:'ntn_'+'x'.repeat(30),state:{},get:async()=>null,save}),'sem-painel');
console.log('notion-sync ok: um bloco contêiner, troca sem página vazia, backoff em 429, sem regravar o que não mudou, modo seco sem credencial');
