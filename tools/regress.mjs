// Offline regression runner with a result cache (CHATGPT-REVIEW 7364582356: speed up the development cycle).
//   node tools/regress.mjs            run every tests/*.test.mjs in sequence, one process at a time
//   node tools/regress.mjs --cached   reuse the last result ONLY if no code or data file changed since then
// The cache key is a SHA-256 over every tracked *.js, *.mjs, *.json, *.css and *.html file (path + content), so ANY change
// to code, data or tests invalidates it. Docs-only changes keep it. A failed run is never cached.
// The cache lives in .cache/regress.json (git-ignored): pass/fail, duration per test, key, date. No secrets.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('..',import.meta.url)),CACHE=ROOT+'.cache/regress.json';
const CODE=/\.(m?js|json|css|html)$/;
export function treeKey(files,read){
 const h=createHash('sha256');for(const f of [...files].filter(f=>CODE.test(f)).sort()){h.update(f+'\0');h.update(read(f));h.update('\0')}return h.digest('hex');
}
export function reusable(cache,key){return !!cache&&cache.key===key&&cache.ok===true&&Array.isArray(cache.tests)&&cache.tests.length>0}
function tracked(){return execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:ROOT,encoding:'utf8'}).split('\n').filter(Boolean).filter(f=>existsSync(ROOT+f))}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const files=tracked(),key=treeKey(files,f=>readFileSync(ROOT+f));
 const cache=existsSync(CACHE)?JSON.parse(readFileSync(CACHE,'utf8')):null;
 if(process.argv.includes('--cached')&&reusable(cache,key)){console.log(`regressão: ${cache.tests.length}/${cache.tests.length} (cache de ${cache.at}, código idêntico, chave ${key.slice(0,12)})`);process.exit(0)}
 const tests=files.filter(f=>/^tests\/[^/]+\.test\.mjs$/.test(f)).sort(),results=[];let ok=true;const t0=Date.now();
 for(const t of tests){const s=Date.now(),r=spawnSync(process.execPath,[t],{cwd:ROOT,encoding:'utf8'});const pass=r.status===0;results.push({test:t,pass,ms:Date.now()-s});
  if(!pass){ok=false;console.log('FALHOU',t,'\n'+(r.stderr||r.stdout||'').split('\n').slice(0,12).join('\n'));break}}
 const total=Date.now()-t0;
 console.log(`regressão: ${results.filter(r=>r.pass).length}/${tests.length} em ${(total/1000).toFixed(1)} s; mais lentos: ${[...results].sort((a,b)=>b.ms-a.ms).slice(0,3).map(r=>r.test.slice(6)+' '+(r.ms/1000).toFixed(1)+'s').join(', ')}`);
 if(ok){mkdirSync(ROOT+'.cache',{recursive:true});writeFileSync(CACHE,JSON.stringify({key,ok,at:new Date().toISOString(),totalMs:total,tests:results},null,1))}
 process.exit(ok?0:1);
}
