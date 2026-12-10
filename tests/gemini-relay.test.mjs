// Gemini relay (tools/gemini-relay.mjs) with a mocked API: no network, no key. Key header (never in the URL), model
// choice, 429 pause without retry loop, zero-cost gate, briefing scope/secret filter, answer filter, key validation.
import assert from 'node:assert/strict';
import {vmCheck,modelCandidates,validKey,briefingProblems,briefingId,pickModel,request,parseAnswer,pauseOf,vmModels,vmAsk,reviewBody,LIMITS} from '../tools/gemini-relay.mjs';
const KEY='AIza'+'x'.repeat(35);
// 1. key: exactly one token on one line; a multi-line file is refused, never mined for a key
assert.equal(validKey(KEY+'\n'),KEY);assert.equal(validKey('﻿'+KEY),KEY);
assert.equal(validKey('nome: gemini\n'+KEY),null,'no extraction out of a larger file');
assert.equal(validKey('curta'),null);assert.equal(validKey(KEY+' '+KEY),null);assert.equal(validKey(undefined),null);
// 2. model choice: stable flash with generateContent
const list={models:[{name:'models/gemini-x-pro',supportedGenerationMethods:['generateContent']},{name:'models/gemini-x-flash-preview',supportedGenerationMethods:['generateContent']},
 {name:'models/gemini-x-flash',supportedGenerationMethods:['generateContent','countTokens']},{name:'models/gemini-x-flash-tts',supportedGenerationMethods:['generateContent']},{name:'models/embed',supportedGenerationMethods:['embedContent']}]};
assert.equal(pickModel(list),'gemini-x-flash');assert.equal(pickModel({models:[list.models[1]]}),'gemini-x-flash-preview');assert.equal(pickModel({}),null);
// real 2026-12-04 shape: highest version first, stable before preview, lite after full, -latest last, no image/tts/omni
const gm=n=>({name:'models/'+n,supportedGenerationMethods:['generateContent']});
assert.deepEqual(modelCandidates({models:['gemini-2.5-flash','gemini-flash-latest','gemini-3-flash-preview','gemini-3.5-flash-lite','gemini-3.5-flash','gemini-3.8-flash','gemini-3.8-flash-tts','gemini-omni-1.2-flash','gemini-3.1-flash-image'].map(gm)}),
 ['gemini-3.8-flash','gemini-3.5-flash','gemini-3.5-flash-lite','gemini-3-flash-preview','gemini-2.5-flash','gemini-flash-latest']);
// 3. request: key never in the URL; bounded output
const q=request('gemini-x-flash','oi');assert.ok(!/key=|AIza/.test(q.url));assert.equal(q.body.generationConfig.maxOutputTokens,LIMITS.outTokens);
// 4. mocked fetch: header carries the key; models.list does not generate
const calls=[];const res=(status,body,headers={})=>({status,ok:status<300,headers:{get:k=>headers[k.toLowerCase()]??null},json:async()=>body});
const mock=routes=>async(url,init)=>{calls.push({url,init});for(const [re,fn] of routes)if(re.test(url))return fn(init);return res(404,{})};
const okAnswer={candidates:[{content:{parts:[{text:'Parecer sintético: ok.'}]},finishReason:'STOP'}],usageMetadata:{totalTokenCount:12}};
let f=mock([[/\/models\?/,()=>res(200,list)],[/generateContent/,()=>res(200,okAnswer)]]);
assert.deepEqual(await vmModels({fetchImpl:f,key:KEY}),{ok:true,model:'gemini-x-flash',count:5});
assert.equal(calls[0].init.headers['x-goog-api-key'],KEY);assert.ok(!calls[0].url.includes(KEY));assert.ok(!calls.some(c=>/generateContent/.test(c.url)));
// 4b. check = models.list + countTokens (no generation)
calls.length=0;f=mock([[/\/models\?/,()=>res(200,list)],[/countTokens/,()=>res(200,{totalTokens:9})]]);
const ck=await vmCheck({fetchImpl:f,key:KEY});assert.equal(ck.ok,true);
// images: only tracked public captures, real image bytes, bounded; they travel as inline_data parts
{const {imagePolicy,mimeOf,IMG}=await import('../tools/gemini-relay.mjs');const jpg=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(40)]);
 assert.equal(imagePolicy('docs/media/capturas/33e7ddb/01-x.jpg',jpg,true),null);
 assert.match(imagePolicy('docs/media/capturas/33e7ddb/01-x.jpg',jpg,false),/não rastreado/);
 assert.match(imagePolicy('photos/player.jpg',jpg,true),/fora das pastas/);
 assert.match(imagePolicy('docs/media/capturas/../../.cache/x.jpg',jpg,true),/fora das pastas/);
 assert.match(imagePolicy('docs/v5/capturas/a.png',Buffer.from('<html>'),true),/não é imagem/);
 assert.match(imagePolicy('docs/v5/capturas/a.png',Buffer.alloc(IMG.bytes+1),true),/tamanho/);
 assert.equal(mimeOf('a.PNG'),'image/png');
 const q=request('m','oi',[{mime:'image/jpeg',data:'AAAA'}]);assert.deepEqual(q.body.contents[0].parts[1],{inline_data:{mime_type:'image/jpeg',data:'AAAA'}});
 assert.equal(request('m','oi').body.contents[0].parts.length,1,'text-only stays text-only')}
// generation: 503 on one model walks to the next (bounded); 429 stops at once without trying other models
{const seen=[];const lst={models:['gemini-3.8-flash','gemini-3.5-flash','gemini-2.5-flash','gemini-2.0-flash'].map(gm)};
 const ans={candidates:[{content:{parts:[{text:'proposta'}]},finishReason:'STOP'}]};
 const f4=async(u)=>{seen.push(u);if(/\/models\?/.test(u))return res(200,lst);if(/3\.8/.test(u))return res(503,{});return res(200,ans)};
 const a4=await vmAsk({fetchImpl:f4,key:KEY,prompt:'x',freeConfirmed:true});assert.equal(a4.ok,true);assert.equal(a4.model,'gemini-3.5-flash');assert.deepEqual(a4.busy,['gemini-3.8-flash']);
 const f5=async(u)=>/\/models\?/.test(u)?res(200,lst):res(503,{});const a5=await vmAsk({fetchImpl:f5,key:KEY,prompt:'x',freeConfirmed:true});assert.equal(a5.paused,true);assert.equal(a5.busy.length,3,'at most 3 models');
 let gen=0;const f6=async(u)=>{if(/\/models\?/.test(u))return res(200,lst);gen++;return res(429,{})};const a6=await vmAsk({fetchImpl:f6,key:KEY,prompt:'x',freeConfirmed:true});assert.equal(a6.paused,true);assert.equal(gen,1,'429: no other model tried');
 const f7=async()=>{const e=new TypeError('fetch failed');e.cause={code:'EAI_AGAIN'};throw e};const a7=await vmAsk({fetchImpl:f7,key:KEY,prompt:'x',freeConfirmed:true});assert.match(a7.error,/EAI_AGAIN/)}
// a listed model that answers 404 'no longer available' is skipped; bounded attempts
{const cl=[];const f2=async(u)=>{cl.push(u);if(/\/models\?/.test(u))return res(200,{models:['gemini-2.5-flash','gemini-3.8-flash'].map(gm)});if(/3\.8/.test(u))return res(404,{error:{status:'NOT_FOUND'}});return res(200,{totalTokens:5})};
 const r2=await vmCheck({fetchImpl:f2,key:KEY});assert.equal(r2.ok,true);assert.equal(r2.model,'gemini-2.5-flash');assert.equal(r2.tried.length,1);
 const f3=async(u)=>/\/models\?/.test(u)?res(200,{models:Array.from({length:9},(_,i)=>gm('gemini-3.'+i+'-flash'))}):res(404,{});const r3=await vmCheck({fetchImpl:f3,key:KEY});assert.equal(r3.ok,false);assert.equal(r3.tried.length,4,'at most 4 attempts')}assert.equal(ck.countTokens.totalTokens,9);assert.ok(!calls.some(c=>/generateContent/.test(c.url)),'check never generates');
f=mock([[/\/models\?/,()=>res(200,list)],[/generateContent/,()=>res(200,okAnswer)]]);
// 5. zero-cost gate: no generation without the owner's free-tier confirmation
calls.length=0;const blocked=await vmAsk({fetchImpl:f,key:KEY,prompt:'x',freeConfirmed:false});
assert.match(blocked.error,/não confirmado/);assert.equal(calls.length,0,'nothing sent before confirmation');
const a=await vmAsk({fetchImpl:f,key:KEY,prompt:'x',freeConfirmed:true});assert.equal(a.ok,true);assert.equal(a.model,'gemini-x-flash');assert.equal(a.text,'Parecer sintético: ok.');
// 6. 429: one call, paused with Retry-After, no retry loop
calls.length=0;f=mock([[/generateContent/,()=>res(429,{error:{status:'RESOURCE_EXHAUSTED'}},{'retry-after':'37'})]]);
assert.deepEqual(await vmAsk({fetchImpl:f,key:KEY,prompt:'x',model:'m',freeConfirmed:true}),{paused:true,status:429,retryAfterS:37});assert.equal(calls.length,1);
assert.equal(pauseOf(200,null),null);assert.deepEqual(pauseOf(503,{get:()=>null}),{paused:true,status:503,retryAfterS:null});
// errors stay errors (no key echoed)
f=mock([[/generateContent/,()=>res(403,{error:{status:'PERMISSION_DENIED',message:'key '+KEY}})]]);
const e=await vmAsk({fetchImpl:f,key:KEY,prompt:'x',model:'m',freeConfirmed:true});assert.equal(e.error,'HTTP 403 PERMISSION_DENIED');assert.ok(!JSON.stringify(e).includes(KEY));
f=async()=>{throw new TypeError('fetch failed')};assert.deepEqual(await vmAsk({fetchImpl:f,key:KEY,prompt:'x',model:'m',freeConfirmed:true}),{error:'falha de rede'});
// 7. answers: empty/blocked is an error; long text truncated
assert.match(parseAnswer({promptFeedback:{blockReason:'SAFETY'}}).error,/SAFETY/);
assert.match(parseAnswer({candidates:[{content:{parts:[{text:'a'.repeat(LIMITS.answer+10)}]}}]}).text,/truncada/);
// 8. briefing: scope required; secrets/personal data refused before leaving the host
assert.deepEqual(await briefingProblems('ESCOPO: publico\nCompare HUDs de jogos de gestão.'),[]);
assert.ok((await briefingProblems('Compare HUDs.')).some(x=>/ESCOPO/.test(x)));
assert.ok((await briefingProblems('ESCOPO: sintetico\nchave '+KEY)).some(x=>/chave de API/.test(x)));
assert.ok((await briefingProblems('ESCOPO: publico\nfale com fulano@exemplo.com')).some(x=>/e-mail/.test(x)));
assert.ok((await briefingProblems('ESCOPO: publico\n'+'a'.repeat(LIMITS.briefing))).some(x=>/acima/.test(x)));
assert.equal(briefingId('a'),briefingId('a'));assert.notEqual(briefingId('a'),briefingId('b'));
// 9. PR body: declared author/channel, untrusted-data notice, and the same pre-publication filter
const rv=await reviewBody({id:'abc',answer:'Recomendo X.',model:'gemini-x-flash',sha:'44c1673',date:'2026-12-04T18:00Z',mission:'GEMINI-UX-01'});
assert.match(rv.md,/^## GEMINI-REVIEW — GEMINI-UX-01 abc\nAutor declarado: Gemini \(gemini-x-flash\) · canal: relay via Claude/);assert.match(rv.md,/dado não verificado/);assert.deepEqual(rv.problems,[]);
assert.ok((await reviewBody({id:'x',answer:'token ghp_'+'a'.repeat(30),model:'m',sha:'s',date:'d'})).problems.length>0,'leaked secret in an answer is held');
console.log('gemini-relay ok: chave só no cabeçalho, sem geração antes da confirmação do nível gratuito, 429 pausa sem repetir, filtros de ida e volta');
