// DOM PROTECTION (P0): secret / sensitive-data scan of the WHOLE Git history (every blob reachable from any ref,
// plus the working tree or a build folder). Values are never printed: only the rule, path, blob and a masked hint.
//   node tools/secret-scan.mjs history          every blob in every commit of every ref (streamed, low memory)
//   node tools/secret-scan.mjs tree [dir]       files on disk (default: tracked files; e.g. dist/ before publishing)
//   --json                                       machine-readable output; exit 1 when a blocking finding exists
// Blocking = credentials and private keys. Personal data (e-mail, phone, CPF) is reported for review: public data of
// professional players and project contact addresses are allowed by an explicit allowlist, never silently.
import {spawn,spawnSync} from 'node:child_process';
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
import {join,relative,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
export const RULES=[
 // credentials: block
 {id:'github-token',block:true,re:/\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/g},
 {id:'google-api-key',block:true,re:/\bAIza[0-9A-Za-z_-]{35}\b/g},
 {id:'google-api-key-aq',block:true,re:/\bAQ\.[A-Za-z0-9_-]{30,}/g}, // newer Google AI Studio key format (owner, 2026-12-04)
 {id:'google-oauth-secret',block:true,re:/\bGOCSPX-[A-Za-z0-9_-]{20,}\b/g},
 {id:'openai-anthropic-key',block:true,re:/\b(sk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,})\b/g},
 {id:'aws-access-key',block:true,re:/\b(AKIA|ASIA)[0-9A-Z]{16}\b/g},
 {id:'slack-token',block:true,re:/\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g},
 {id:'private-key',block:true,re:/-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP |ENCRYPTED )?PRIVATE KEY-----/g},
 {id:'jwt',block:true,re:/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g},
 {id:'url-credentials',block:true,re:/\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@"'<>]{1,64}:[^\s:/@"'<>]{3,128}@[A-Za-z0-9.-]+/g},
 {id:'generic-secret-assignment',block:true,re:/\b(?:password|passwd|secret|api[_-]?key|access[_-]?token|client[_-]?secret|auth[_-]?token)\b["']?\s*[:=]\s*["']([A-Za-z0-9+/_=.-]{16,})["']/gi},
 // personal data: review
 {id:'email',block:false,re:/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g},
 {id:'phone-br',block:false,re:/(?<![\w.#/-])(?:\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9\d{4}[\s.-]?\d{4}(?![\w.-])/g},
 {id:'cpf',block:false,re:/(?<![\d./-])\d{3}\.\d{3}\.\d{3}-\d{2}(?![\d./-])/g},
];
// allowed on purpose (reviewed): placeholders, documentation examples, noreply addresses, test fixtures
export const ALLOW=[
 {rule:'email',re:/@(users\.noreply\.github\.com|anthropic\.com|example\.(com|org)|exemplo\.com|localhost)\b/i},
 {rule:'email',re:/^(noreply|no-reply|security|privacy|contato|suporte)@/i},
 {rule:'*',re:/^(x{6,}|a{6,}|0{6,})$/i},
 // the two invented fixtures committed whole in 2d04ecf (tests/secret-scan.test.mjs); the test now builds its values by
 // concatenation, but history keeps these exact strings: allowed by exact value only, in that file only (see scanText)
 {rule:'url-credentials',path:/^tests\/secret-scan\.test\.mjs$/,re:/^https:\/\/admin:S3cr3tPassw0rd@db\.example\.net$/},
 {rule:'generic-secret-assignment',path:/^tests\/secret-scan\.test\.mjs$/,re:/^Qw8Er2Ty6Ui0Op4As8Df$/},
 // Owner decision 2026-12-10: the Firebase WEB key is public by design (the browser needs it to sign in; access is limited by the
 // Firestore rules and the allowed domains). Allowed ONLY when (1) the file is login-config.js and (2) the value has exactly the
 // shape of that key. It covers only the two rules that flag it. Any other key or token, and this same key in any other file, still blocks.
 {rule:'google-api-key',path:/(^|\/)login-config\.js$/,re:/^AIza[0-9A-Za-z_-]{35}$/},
 {rule:'generic-secret-assignment',path:/(^|\/)login-config\.js$/,re:/^AIza[0-9A-Za-z_-]{35}$/},
];
export const SKIP_PATH=/(^|\/)(node_modules|\.git)\//;
const mask=v=>{const s=String(v);return s.length<=8?'*'.repeat(s.length):s.slice(0,4)+'…'+s.slice(-2)+' ('+s.length+')'};
// test files are allowed to carry FAKE secrets only when they are visibly synthetic (repeated chars)
const synthetic=v=>/(.)\1{9,}|(..)\2{7,}|(A1b2){4,}|ABCDEFG|abcdefg|0123456|EXAMPLE|(.)\4{5,}/.test(v); // group 4: a backreference to a non-participating group matches "" in JS
export function scanText(text,path=''){
 const out=[];
 for(const r of RULES){r.re.lastIndex=0;let m;
  while((m=r.re.exec(text))){const v=r.id==='generic-secret-assignment'?m[1]:m[0]; // only that rule captures the value; elsewhere group 1 is a prefix
   if(ALLOW.some(a=>(a.rule===r.id||a.rule==='*')&&(!a.path||a.path.test(path))&&a.re.test(v)))continue;
   if(/^tests\//.test(path)&&synthetic(v))continue;
   // a private-key HEADER with no key body is a string (sanitizer fixtures), not a key; outside tests it still blocks
   if(r.id==='private-key'&&/^tests\//.test(path)&&!/PRIVATE KEY-----\s{0,4}[A-Za-z0-9+/=]{64,}/.test(text.slice(m.index,m.index+400)))continue;
   const line=text.slice(0,m.index).split('\n').length;
   out.push({rule:r.id,block:r.block,path,line,hint:mask(v)});
   if(out.length>200)return out;}
 }
 return out;
}
const textual=buf=>{const n=Math.min(buf.length,8000);for(let i=0;i<n;i++)if(buf[i]===0)return false;return true};
// every blob of every ref, deduplicated by blob id, streamed through one `git cat-file --batch`
export async function scanHistory(cwd=ROOT,{maxBlob=8e6}={}){
 const list=spawnSync('git',['rev-list','--all','--objects'],{cwd,encoding:'utf8',maxBuffer:1<<28}).stdout.trim().split('\n');
 const paths=new Map();for(const l of list){const i=l.indexOf(' ');if(i>0){const sha=l.slice(0,i),p=l.slice(i+1);if(!paths.has(sha))paths.set(sha,p)}}
 const shas=[...paths.keys()],findings=[];let blobs=0,bytes=0;
 const cat=spawn('git',['cat-file','--batch'],{cwd});let buf=Buffer.alloc(0),need=null,cur=null;
 const done=new Promise((res,rej)=>{cat.on('close',res);cat.on('error',rej)});
 cat.stdout.on('data',chunk=>{buf=Buffer.concat([buf,chunk]);
  for(;;){
   if(need===null){const nl=buf.indexOf(10);if(nl<0)break;const hdr=buf.slice(0,nl).toString();buf=buf.slice(nl+1);const [sha,type,size]=hdr.split(' ');
    if(type==='missing'){continue}cur={sha,type,size:Number(size)};need=cur.size+1}
   if(buf.length<need)break;
   const body=buf.slice(0,cur.size);buf=buf.slice(need);need=null;
   if(cur.type==='blob'&&cur.size<=maxBlob&&textual(body)){const p=paths.get(cur.sha)||'?';if(!SKIP_PATH.test(p)){blobs++;bytes+=cur.size;for(const f of scanText(body.toString('utf8'),p))findings.push({...f,blob:cur.sha.slice(0,10)})}}
  }});
 for(const s of shas)cat.stdin.write(s+'\n');cat.stdin.end();await done;
 const commits=Number(spawnSync('git',['rev-list','--all','--count'],{cwd,encoding:'utf8'}).stdout.trim());
 return {scope:'history',commits,blobs,bytes,findings};
}
export function scanTree(dir=null,cwd=ROOT){
 const files=dir?walk(join(cwd,dir)).map(f=>relative(cwd,f).replace(/\\/g,'/')):spawnSync('git',['ls-files'],{cwd,encoding:'utf8',maxBuffer:1<<26}).stdout.trim().split('\n');
 const findings=[];let n=0;
 for(const f of files){if(SKIP_PATH.test(f))continue;let b;try{b=readFileSync(join(cwd,f))}catch{continue}if(b.length>8e6||!textual(b))continue;n++;findings.push(...scanText(b.toString('utf8'),f))}
 return {scope:dir||'tracked',files:n,findings};
}
function walk(d){const o=[];if(!existsSync(d))return o;for(const e of readdirSync(d)){const p=join(d,e);const s=statSync(p);if(s.isDirectory())o.push(...walk(p));else o.push(p)}return o}
export function summarize(r){
 const by={};for(const f of r.findings){const k=f.rule+(f.block?' [BLOQUEIA]':' [revisar]');(by[k]??=new Set()).add(f.path)}
 return Object.fromEntries(Object.entries(by).map(([k,s])=>[k,{arquivos:s.size,exemplos:[...s].slice(0,6)}]));
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [cmd,arg]=process.argv.slice(2),json=process.argv.includes('--json');
 const r=cmd==='history'?await scanHistory():cmd==='tree'?scanTree(arg&&!arg.startsWith('--')?arg:null):null;
 if(!r){console.error('uso: node tools/secret-scan.mjs history|tree [dir] [--json]');process.exit(2)}
 const blocking=r.findings.filter(f=>f.block);
 if(json)console.log(JSON.stringify({...r,findings:r.findings.slice(0,500)}));
 else{console.log(`${r.scope}: ${r.commits!=null?r.commits+' commits, '+r.blobs+' blobs ('+(r.bytes/1e6).toFixed(1)+' MB)':r.files+' arquivos'}; bloqueantes ${blocking.length}, para revisar ${r.findings.length-blocking.length}`);
  for(const [k,v] of Object.entries(summarize(r)))console.log(`  ${k}: ${v.arquivos} arquivo(s) — ${v.exemplos.join(', ')}`);
  for(const f of blocking.slice(0,40))console.log(`  ✗ ${f.rule} ${f.path}:${f.line} ${f.blob?'blob '+f.blob+' ':''}${f.hint}`)}
 process.exit(blocking.length?1:0);
}
