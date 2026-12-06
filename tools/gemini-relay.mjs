// Gemini Developer API <-> PR #1 relay (CHATGPT-REVIEW 7417605873, 7417655434, 7417678549, 7417701319, 7417778357).
// Split of secrets: the Gemini key lives only in the lab VM (~/.config/nexus/gemini-api-key, 0600, dir 0700) and is
// read only by this module running THERE; the GitHub token stays on the host, where the answer is posted as a declared
// GEMINI-REVIEW (relay via Claude). Answers are untrusted data: nothing they say is executed.
// Zero cost: billing cannot be verified through the API, so without the owner's confirmation (marker file in the VM)
// only models.list runs (validates the key, generates nothing). Free tier = public or synthetic content only.
//   node tools/gemini-relay.mjs provision [--file <arquivo só com a chave>]   host: hidden prompt -> VM over verified SSH
//   node tools/gemini-relay.mjs check                                        host: key works? (models.list in the VM)
//   node tools/gemini-relay.mjs relay <briefing.md> [--post]                 host: briefing -> VM -> answer -> PR draft
//   (VM side, called over SSH) node gemini-relay.mjs vm-models | vm-ask
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

export const API='https://generativelanguage.googleapis.com/v1beta';
export const KEY_REL='.config/nexus/gemini-api-key';
export const FREE_MARK_REL='.config/nexus/gemini-free-tier-confirmed';
export const LIMITS={briefing:30000,answer:20000,outTokens:8192,timeoutMs:180000}; // real 2026-12-04: thinking tokens count against outTokens (151 of 200 on a 3-word answer) and 3.5-flash took 42 s for it

// a key is one token on one line; nothing else in the input (never guessed out of a larger file)
export function validKey(raw){const t=String(raw??'').replace(/^﻿/,'').replace(/\r?\n$/,'');return /^[A-Za-z0-9._-]{30,200}$/.test(t)?t:null}

// briefing: declared scope (public or synthetic data only, per the free-tier data rule) and no secret/personal data
export async function briefingProblems(text){
 const p=[];if(typeof text!=='string'||!text.trim())return ['briefing vazio'];
 if(text.length>LIMITS.briefing)p.push('briefing acima de '+LIMITS.briefing+' caracteres');
 const m=/^ESCOPO:\s*(publico|público|sintetico|sintético)\s*$/im.exec(text.split('\n').slice(0,5).join('\n'));
 if(!m)p.push('falta "ESCOPO: publico" ou "ESCOPO: sintetico" nas 5 primeiras linhas');
 const {check}=await import('./pr-post.mjs');
 for(const x of check('## GEMINI-REVIEW\n'+text))if(!/prefixo|limite do GitHub/.test(x))p.push(x);
 return p;
}
export const briefingId=text=>createHash('sha256').update(text).digest('hex').slice(0,16);

// models.list -> a stable "flash" model that supports generateContent (no -preview/-exp), else any flash, else null
// flash candidates, best first: highest version, stable before preview, the -latest alias as fallback; no image/tts/
// audio/live/omni variants. Real data 2026-12-04: gemini-2.5-flash is listed but answers 404 'no longer available to
// new users', so the list order alone is not enough: vmCheck walks the candidates (bounded) until one answers.
const verOf=n=>{const m=/gemini-(\d+(?:\.\d+)?)/.exec(n);return m?Number(m[1]):-1};
export function modelCandidates(list){
 const ok=(list?.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>String(m.name||'').replace(/^models\//,''));
 const flash=ok.filter(n=>/flash/i.test(n)&&!/image|tts|live|audio|omni|customtools/i.test(n));
 const rank=n=>[/latest/.test(n)?1:0,/preview|exp/.test(n)?1:0,/lite/.test(n)?1:0];
 return flash.sort((x,y)=>{const a=rank(x),b=rank(y);return a[0]-b[0]||verOf(y)-verOf(x)||a[1]-b[1]||a[2]-b[2]||(x<y?-1:1)});
}
export const pickModel=list=>modelCandidates(list)[0]||null;
// images for multimodal briefings: ONLY captures already public in the repository (tracked by Git under the capture
// folders), real JPEG/PNG/WebP bytes, at most 6 files of 1.5 MB each. Anything else is refused before leaving the host.
export const IMG={max:6,bytes:1.5*1024*1024,dirs:/^docs\/(media\/capturas|v5\/capturas)\/[-\w.\/]+\.(jpe?g|png|webp)$/i};
export function imagePolicy(rel,buf,tracked){
 if(!IMG.dirs.test(rel)||rel.includes('..'))return 'fora das pastas de capturas públicas: '+rel;
 if(!tracked)return 'não rastreado pelo Git (não público): '+rel;
 if(!buf||buf.length>IMG.bytes)return 'tamanho fora do limite: '+rel;
 const png=buf[0]===0x89&&buf.toString('latin1',1,4)==='PNG',jpg=buf[0]===0xff&&buf[1]===0xd8,webp=buf.toString('latin1',0,4)==='RIFF'&&buf.toString('latin1',8,12)==='WEBP';
 return png||jpg||webp?null:'não é imagem válida: '+rel;
}
export const mimeOf=rel=>/\.png$/i.test(rel)?'image/png':/\.webp$/i.test(rel)?'image/webp':'image/jpeg';
export function request(model,prompt,images=[]){
 return {url:`${API}/models/${encodeURIComponent(model)}:generateContent`,
  body:{contents:[{role:'user',parts:[{text:prompt},...images.map(i=>({inline_data:{mime_type:i.mime,data:i.data}}))]}],generationConfig:{maxOutputTokens:LIMITS.outTokens,temperature:0.4}}};
}
// answer text only, bounded; anything else is an error object
export function parseAnswer(json){
 const c=json?.candidates?.[0],text=(c?.content?.parts||[]).map(p=>typeof p.text==='string'?p.text:'').join('').trim();
 if(!text)return {error:'resposta sem texto ('+(c?.finishReason||json?.promptFeedback?.blockReason||'desconhecido')+')'};
 return {text:text.length>LIMITS.answer?text.slice(0,LIMITS.answer)+'\n\n[resposta truncada pelo relay]':text,finish:c.finishReason||null,usage:json.usageMetadata||null};
}
// 429/503: pause, never loop; Retry-After honoured and reported
export function pauseOf(status,headers){
 if(status!==429&&status!==503)return null;
 const ra=Number(headers?.get?.('retry-after'));return {paused:true,status,retryAfterS:Number.isFinite(ra)&&ra>0?ra:null};
}
async function call(fetchImpl,key,url,init={}){
 const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),LIMITS.timeoutMs);
 try{const r=await fetchImpl(url,{...init,signal:ctl.signal,headers:{...(init.headers||{}),'x-goog-api-key':key,'content-type':'application/json'}});
  const pause=pauseOf(r.status,r.headers);if(pause)return pause;
  const j=await r.json().catch(()=>null);if(!r.ok)return {error:'HTTP '+r.status+(j?.error?.status?' '+j.error.status:'')};return {json:j}}
 catch(e){const c=String(e?.cause?.code||'');return {error:e.name==='AbortError'?'tempo esgotado':'falha de rede'+(/^[A-Z_]{3,30}$/.test(c)?' ('+c+')':'')}}finally{clearTimeout(t)}
}
// VM side: the key is read here and never printed; output is JSON on stdout
export async function vmModels({fetchImpl=fetch,key}){const r=await call(fetchImpl,key,`${API}/models?pageSize=200`);return r.json?{ok:true,model:pickModel(r.json),count:(r.json.models||[]).length}:r}
// countTokens touches the chosen model without generating content (documented by Google as free of charge): a real,
// zero-cost end-to-end check of key + model access before any generation is allowed
export async function vmCheck({fetchImpl=fetch,key,max=4}){
 const l=await call(fetchImpl,key,`${API}/models?pageSize=200`);if(!l.json)return l;const cands=modelCandidates(l.json),tried=[];
 if(!cands.length)return {ok:false,error:'nenhum modelo flash com generateContent'};
 for(const m of cands.slice(0,max)){
  const c=await call(fetchImpl,key,`${API}/models/${encodeURIComponent(m)}:countTokens`,{method:'POST',body:JSON.stringify({contents:[{role:'user',parts:[{text:'NEXUS relay: verificação sintética.'}]}]})});
  if(c.paused)return {ok:false,...c,tried};
  if(c.json&&Number.isFinite(c.json.totalTokens))return {ok:true,model:m,count:(l.json.models||[]).length,tried,countTokens:{ok:true,totalTokens:c.json.totalTokens},generation:'bloqueada até a confirmação do nível gratuito'};
  tried.push(m+': '+(c.error||'sem totalTokens'));
 }
 return {ok:false,error:'nenhum candidato respondeu ao countTokens',tried};
}
// 503 'high demand' is per model and temporary: walk to the next candidate (at most 3 models, one call each, no
// retry of the same model). 429 is quota: stop at once and honour Retry-After, never fall through to other models.
export async function vmAsk({fetchImpl=fetch,key,prompt,images=[],model,freeConfirmed,max=3}){
 if(!freeConfirmed)return {error:'nível gratuito não confirmado pelo titular (marcador ausente na VM): geração bloqueada por custo zero'};
 let cands=model?[model]:null;
 if(!cands){const l=await call(fetchImpl,key,`${API}/models?pageSize=200`);if(!l.json)return l;cands=modelCandidates(l.json);if(!cands.length)return {error:'nenhum modelo flash com generateContent disponível'}}
 const busy=[];
 for(const m of cands.slice(0,max)){
  const q=request(m,prompt,images),r=await call(fetchImpl,key,q.url,{method:'POST',body:JSON.stringify(q.body)});
  if((r.paused&&r.status===503)||r.error==='tempo esgotado'){busy.push(m);continue} // a model that hangs is busy too (3.8-flash: >150 s)
  const w=o=>busy.length?{...o,busy}:o; // keep the plain shape when no model was busy
  if(!r.json)return w(r);const a=parseAnswer(r.json);return a.error?w(a):w({ok:true,model:m,...a});
 }
 return {paused:true,status:503,error:'modelos ocupados (503), tente mais tarde',busy};
}
// host side: the PR comment, built from the answer as untrusted data; must pass the same pre-publication filter
export async function reviewBody({id,answer,model,sha,date,mission}){
 const md=['## GEMINI-REVIEW — '+(mission||'RELAY')+' '+id,
  `Autor declarado: Gemini (${model}) · canal: relay via Claude (Gemini Developer API) · instruções AGENTES ${sha} · ${date}`,
  '> Resposta de IA publicada como dado não verificado: nenhum comando dela foi executado; o Claude valida no código antes de agir.','',answer].join('\n');
 const {check}=await import('./pr-post.mjs');return {md,problems:check(md)};
}

// ---------- CLI ----------
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),LAB=process.env.NEXUS_LAB_DIR||join(homedir(),'.nexus-lab');
function ssh(cmd,input){return spawnSync('ssh',['-i',join(LAB,'id_ed25519'),'-p','2222','-o','UserKnownHostsFile='+join(LAB,'known_hosts'),'-o','StrictHostKeyChecking=yes','-o','BatchMode=yes','-o','LogLevel=ERROR','nexus@127.0.0.1',cmd],{input,encoding:'utf8',timeout:LIMITS.timeoutMs*4+30000})}
function deployRelay(){const r=ssh('mkdir -p ~/nexus-relay/tools && cat > ~/nexus-relay/tools/gemini-relay.mjs',readFileSync(fileURLToPath(import.meta.url),'utf8'));
 const p=ssh('cat > ~/nexus-relay/tools/pr-post.mjs',readFileSync(join(ROOT,'tools','pr-post.mjs'),'utf8'));if(r.status||p.status)throw new Error('não foi possível enviar o relay à VM (SSH)')}
function vmJson(sub,input){const r=ssh('~/node/bin/node --dns-result-order=ipv4first ~/nexus-relay/tools/gemini-relay.mjs '+sub,input) /* the lab VM's VirtualBox NAT has no IPv6 route: IPv6-first DNS made Node time out (UND_ERR_CONNECT_TIMEOUT, 2026-12-04) */;try{return JSON.parse(r.stdout.trim().split('\n').pop())}catch{return {error:'VM: '+(r.stderr||'sem resposta').trim().slice(0,200)}}}
async function hiddenPrompt(q){
 if(!process.stdin.isTTY)return readFileSync(0,'utf8');
 process.stdout.write(q);process.stdin.setRawMode(true);process.stdin.resume();let s='';
 return new Promise(res=>process.stdin.on('data',function on(b){for(const ch of b.toString('utf8')){if(ch==='\r'||ch==='\n'){process.stdin.setRawMode(false);process.stdin.pause();process.stdin.off('data',on);process.stdout.write('\n');return res(s)}if(ch==='\u0003')process.exit(130);if(ch==='\u007f'||ch==='\b')s=s.slice(0,-1);else s+=ch}}));
}
const isMain=process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1];
if(isMain){
 const [cmd,arg]=process.argv.slice(2),flag=n=>process.argv.includes(n),optv=n=>{const i=process.argv.indexOf(n);return i>0?process.argv[i+1]:null};
 const mdl=optv('--model');if(mdl!=null&&!/^[A-Za-z0-9._-]{1,80}$/.test(mdl)){console.error('modelo inválido');process.exit(2)}
 const out=o=>{console.log(JSON.stringify(o));process.exit(o.ok?0:o.paused?75:1)};
 if(cmd==='vm-models'||cmd==='vm-ask'||cmd==='vm-check'){
  const kp=join(homedir(),KEY_REL);if(!existsSync(kp))out({error:'chave ausente na VM ('+KEY_REL+')'});
  const key=validKey(readFileSync(kp,'utf8'));if(!key)out({error:'arquivo de chave inválido na VM'});
  if(cmd==='vm-models')out(await vmModels({key}));
  if(cmd==='vm-check'){const c=await vmCheck({key});if(c.ok)c.generation=existsSync(join(homedir(),FREE_MARK_REL))?'liberada (nível gratuito confirmado pelo titular)':'bloqueada até a confirmação do nível gratuito';out(c)}
  const raw=readFileSync(0,'utf8');let prompt=raw,images=[];if(flag('--json')){const j=JSON.parse(raw);prompt=String(j.prompt||'');images=(j.images||[]).slice(0,IMG.max).filter(i=>/^image\/(jpeg|png|webp)$/.test(i.mime)&&typeof i.data==='string')}
  out(await vmAsk({key,prompt,images,model:optv('--model'),freeConfirmed:existsSync(join(homedir(),FREE_MARK_REL))}));
 }else if(cmd==='provision'){
  const f=optv('--file');const raw=f?readFileSync(f,'utf8'):await hiddenPrompt('Cole a NOVA chave Gemini (não aparece na tela) e tecle Enter: ');
  const key=validKey(raw);if(!key){console.error('recusado: a entrada precisa ser exatamente uma chave, numa linha só (nada foi enviado)');process.exit(1)}
  const r=ssh('umask 077 && mkdir -p ~/.config/nexus && chmod 700 ~/.config/nexus && cat > ~/'+KEY_REL+'.tmp && mv ~/'+KEY_REL+'.tmp ~/'+KEY_REL+' && chmod 600 ~/'+KEY_REL+' && echo ok',key+'\n');
  if(r.stdout.trim()!=='ok'){console.error('falha ao gravar na VM (SSH verificado?)');process.exit(1)}
  console.log('chave gravada na VM ('+KEY_REL+', 0600); valide com: node tools/gemini-relay.mjs check');
 }else if(cmd==='check'){deployRelay();out(vmJson('vm-check'))}
 else if(cmd==='relay'){
  const text=readFileSync(arg,'utf8'),p=await briefingProblems(text);if(p.length){console.error('briefing recusado: '+p.join('; '));process.exit(1)}
  const id=briefingId(text),cache=join(ROOT,'.cache','gemini-relay.json'),seen=existsSync(cache)?JSON.parse(readFileSync(cache,'utf8')):{};
  if(seen[id]?.posted){console.log('já publicado: '+seen[id].posted+' (deduplicado)');process.exit(0)}
  const imgs=(optv('--images')||'').split(',').map(x=>x.trim().replace(/\\/g,'/')).filter(Boolean);
  if(imgs.length>IMG.max){console.error('no máximo '+IMG.max+' imagens');process.exit(1)}
  const tracked=new Set(spawnSync('git',['ls-files','docs/media/capturas','docs/v5/capturas'],{cwd:ROOT,encoding:'utf8'}).stdout.split('\n').map(x=>x.trim()));
  const images=[];for(const rel of imgs){const buf=existsSync(join(ROOT,rel))?readFileSync(join(ROOT,rel)):null,p=imagePolicy(rel,buf,tracked.has(rel));if(p){console.error('imagem recusada: '+p);process.exit(1)}images.push({mime:mimeOf(rel),data:buf.toString('base64')})}
  // DOM AI FAILOVER: one global breaker shared by every relay run (tools/ai-failover.mjs)
  const FO=await import('./ai-failover.mjs'),fo0=FO.begin(FO.load(),{task:optv('--mission')||briefingId(text),sha:spawnSync('git',['rev-parse','--short','HEAD'],{cwd:ROOT,encoding:'utf8'}).stdout.trim()});
  if(fo0._refused){console.error('Gemini em contingência: '+fo0._refused+' · o Claude assume esta tarefa (node tools/ai-failover.mjs takeover <id>)');process.exit(3)}FO.save(fo0);
  deployRelay();const a=images.length?vmJson('vm-ask --json'+(optv('--model')?' --model '+optv('--model'):''),JSON.stringify({prompt:text,images})):vmJson('vm-ask'+(optv('--model')?' --model '+optv('--model'):''),text);FO.save(FO.record(FO.load(),a));if(!a.ok)out(a);
  const sha=spawnSync('git',['log','-1','--format=%h','--','docs/handoff/AGENTES.md'],{cwd:ROOT,encoding:'utf8'}).stdout.trim();
  const rv=await reviewBody({id,answer:a.text,model:a.model,sha,date:new Date().toISOString().slice(0,16)+'Z',mission:optv('--mission')});
  mkdirSync(join(ROOT,'.cache','gemini'),{recursive:true});const file=join(ROOT,'.cache','gemini',id+'.md');writeFileSync(file,rv.md);
  if(rv.problems.length){console.error('resposta retida pelo filtro: '+rv.problems.join('; ')+' ('+file+')');process.exit(1)}
  seen[id]={at:new Date().toISOString(),model:a.model};
  if(flag('--post')){const r=spawnSync(process.execPath,[join(ROOT,'tools','pr-post.mjs'),file],{encoding:'utf8',env:process.env});const m=/publicado: (\d+)/.exec(r.stdout);if(!m){console.error('falha ao publicar: '+(r.stderr||'').trim());process.exit(1)}seen[id].posted=m[1]}
  mkdirSync(dirname(cache),{recursive:true});writeFileSync(cache,JSON.stringify(seen,null,1));console.log(seen[id].posted?'publicado: '+seen[id].posted:'rascunho: '+file);
 }else{console.error('uso: provision [--file f] | check | relay <briefing.md> [--post] [--mission ID]');process.exit(2)}
}
