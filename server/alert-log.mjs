// Permanent BETA alert.log (owner order 7452605612): JSONL, append-only, rotated by size and by UTC day, bounded retention,
// local only (outside the webroot and Git: .cache/logs), never exposed by any endpoint. Resilient: a write failure is
// counted and never throws into the request. Context and stacks are sanitized (no tokens, cookies, invites, passwords,
// e-mails, raw payloads or saves). Does not touch the engine.
import {appendFileSync,statSync,renameSync,existsSync,unlinkSync,mkdirSync,utimesSync} from 'node:fs';
import {join,basename} from 'node:path';
import {randomBytes} from 'node:crypto';
const SECRET=/token|cookie|authorization|pass|pin|secret|invite|convite|code|mail|snap|squad|payload|body|save|hash|lineup/i;
export function clean(s){return String(s??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/Bearer\s+[^\s"',;]+/gi,'Bearer [oculto]')
 .replace(/\b(pin|token|secret|senha|password|passwd|key|chave|cookie|code|codigo)(["']?\s*[:=]\s*["']?)[^\s"',;}&]+/gi,'$1$2[oculto]')
 .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,'[e-mail]').replace(/\b[0-9a-f]{24,}\b/gi,'[hex oculto]')
 .replace(/[A-Za-z]:[\/][^\s:)"']+|\/(?:home|Users|root)\/[^\s:)"']+/g,m=>'['+basename(m)+']').slice(0,300)}
export function scrub(v,depth=0){if(v==null||typeof v==='number'||typeof v==='boolean')return v;if(typeof v==='string')return clean(v);
 if(depth>=3)return '[fundo]';if(Array.isArray(v))return v.slice(0,10).map(x=>scrub(x,depth+1));
 if(typeof v==='object'){const o={};for(const [k,x] of Object.entries(v).slice(0,20))o[clean(k).slice(0,40)]=SECRET.test(k)?'[redigido]':scrub(x,depth+1);return o}return '[tipo]'}
const day=t=>new Date(t).toISOString().slice(0,10);
export function createAlertLog({dir,build='dev',file='alert.log',maxBytes=1048576,keep=5,now=()=>Date.now()}={}){
 const path=dir?join(dir,file):null,stats={written:0,dropped:0};
 function rotate(){for(let i=keep;i>=1;i--){const from=i===1?path:path+'.'+(i-1),to=path+'.'+i;if(!existsSync(from))continue;if(i===keep&&existsSync(to))unlinkSync(to);renameSync(from,to)}}
 function log(level,module,code,ctx,err){
  try{if(!path)throw new Error('sem diretório');mkdirSync(dir,{recursive:true});
   if(existsSync(path)){const st=statSync(path);if(st.size>=maxBytes||day(st.mtimeMs)!==day(now()))rotate()}
   const rec={ts:new Date(now()).toISOString(),level,module,code,build,cid:randomBytes(6).toString('hex'),ctx:scrub(ctx||{})};
   if(err){rec.error=clean(err.message||err);if(err.stack)rec.stack=String(err.stack).split('\n').slice(0,6).map(clean)}
   appendFileSync(path,JSON.stringify(rec)+'\n');stats.written++;
   // the day rotation reads the file's mtime: stamp it with the same clock that is compared (deterministic with an injected clock)
   try{const at=new Date(now());utimesSync(path,at,at)}catch{}
   return rec.cid}
  catch(e){stats.dropped++;try{console.error('alert.log indisponível:',clean(e.message))}catch{}return null}}
 return {log,stats,path};
}
