// Private offline demo for the owner's daily playtest (7388055807, 7388086599). Not production, not the Live Demo.
//   node tools/private-demo.mjs promote [--local-only] [--force]
//        clean worktree only (the demo comes from a commit, never from files being edited) -> mem-guard ->
//        regression (reused when the tree is unchanged) -> build -> Live Demo report for this exact tree (runs it if
//        missing) -> GitHub CI green for HEAD (GH_TOKEN; --local-only skips it and the badge says so) ->
//        copy dist/ to <home>/releases/<sha>, add the DEMO PRIVADA badge, switch current.json atomically.
//        Any failed gate keeps the previous demo untouched. Same SHA already live: nothing to do.
//   node tools/private-demo.mjs status | rollback | shortcut
// <home> = NEXUS_DEMO_HOME or %LOCALAPPDATA%\DOM-Demo. Saves live in the browser under http://127.0.0.1:47610
// (one origin for every demo version, separate from development and production); nothing here touches them.
import {spawnSync,execFileSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync,readdirSync,rmSync,cpSync,statSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const home=()=>process.env.NEXUS_DEMO_HOME||join(process.env.LOCALAPPDATA||join(process.env.HOME||'.','.local','share'),'DOM-Demo');
export const SHORTCUT='DOM Esports Manager - Demo.lnk',KEEP=3;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// Visible DEMO PRIVADA label with version / SHA / date and short notes; idempotent (replaces an earlier badge).
export function injectBadge(html,{sha,version,date,ci,notes=[]}){
 const clean=String(html).replace(/<!--dom-demo-->[\s\S]*?<!--\/dom-demo-->/g,'');
 const list=notes.slice(0,8).map(n=>`<li>${esc(n)}</li>`).join('');
 const badge=`<!--dom-demo--><details class="dom-demo-badge" style="position:fixed;left:10px;bottom:10px;z-index:2147483000;max-width:min(420px,90vw);font:12px/1.4 system-ui,sans-serif;color:#edf4f8;background:rgba(9,14,20,.92);border:1px solid #c8f86a;border-radius:8px;padding:4px 10px"><summary style="cursor:pointer;color:#c8f86a;font-weight:700">DEMO PRIVADA · ${esc(version||'?')} · ${esc(sha)} · ${esc(date)}</summary><p style="margin:6px 0">Teste pessoal do titular, offline. Não é a versão publicada. CI: ${esc(ci)}.</p>${list?`<ul style="margin:0 0 6px;padding-left:18px">${list}</ul>`:''}<p style="margin:0 0 4px;color:#96a7b5">Saves desta demo ficam só neste navegador (127.0.0.1:47610). Use “Nova carreira” para começar outro teste; nada é apagado automaticamente.</p></details><!--/dom-demo-->`;
 return clean.includes('</body>')?clean.replace('</body>',badge+'</body>'):clean+badge}

// Releases to delete: keep the newest KEEP, always the current, the previous (rollback) and the one an open session uses.
export function toPrune(releases,{keep=KEEP,current,prev,running}={}){
 const sorted=[...releases].sort((a,b)=>b.time-a.time),safe=new Set([current,prev,running].filter(Boolean));
 return sorted.filter((r,i)=>i>=keep&&!safe.has(r.sha)).map(r=>r.sha)}

export function readCurrent(h=home()){try{return JSON.parse(readFileSync(join(h,'current.json'),'utf8'))}catch{return null}}
export function writeCurrent(h,info){const tmp=join(h,'current.json.tmp');writeFileSync(tmp,JSON.stringify(info,null,1));renameSync(tmp,join(h,'current.json'))}
const alive=pid=>{try{process.kill(pid,0);return true}catch{return false}};
export function runningSha(h=home()){try{const j=JSON.parse(readFileSync(join(h,'running.json'),'utf8'));return alive(j.pid)?j.sha:null}catch{return null}}

const git=(...a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8'}).trim();
const step=(name,cmd,args)=>{console.log('· '+name);const r=spawnSync(cmd,args,{cwd:ROOT,stdio:'inherit'});if(r.status!==0)throw new Error(name+' falhou (código '+r.status+'); a demo atual continua a mesma');};
function demoReportOk(tree,short){const dir=join(ROOT,'live-demo','reports');if(!existsSync(dir))return false;
 const last=readdirSync(dir).filter(d=>existsSync(join(dir,d,'report.json'))).sort().pop();if(!last)return false;
 try{const r=JSON.parse(readFileSync(join(dir,last,'report.json'),'utf8')),s=r.summary||{};return r.tree===tree&&r.commit===short&&s.features>0&&s.passing===s.features&&!s.failing&&!s.errors}catch{return false}}
async function ciState(sha){const t=process.env.GH_TOKEN;if(!t)return null;
 const r=await fetch(`https://api.github.com/repos/gabsmaco/nexus-manager/actions/runs?head_sha=${sha}&per_page=10`,{headers:{Authorization:'Bearer '+t,'User-Agent':'nexus-dev'}});if(!r.ok)throw new Error('CI: GitHub respondeu '+r.status);
 const runs=(await r.json()).workflow_runs||[];if(!runs.length)return 'sem execução';if(runs.some(x=>x.status!=='completed'))return 'em andamento';return runs.every(x=>x.conclusion==='success')?'aprovado':'falhou'}

async function promote({localOnly,force}){
 const h=home();mkdirSync(join(h,'releases'),{recursive:true});
 if(git('--no-optional-locks','status','--porcelain'))throw new Error('há alterações não commitadas: a demo só usa commits estáveis');
 const sha=git('rev-parse','HEAD'),short=sha.slice(0,7),cur=readCurrent(h);
 if(cur?.sha===short&&!force){console.log('demo já está em '+short+'; nada a fazer');return}
 let ci='não verificado (--local-only)';
 if(!localOnly){const st=await ciState(sha);if(st===null)throw new Error('sem GH_TOKEN para conferir o CI; use --local-only para promover só com os testes locais');if(st!=='aprovado')throw new Error('CI '+st+' para '+short);ci='aprovado'}
 step('memória','node',['tools/mem-guard.mjs']);
 step('regressão','node',['tools/regress.mjs','--cached']);
 step('build','node',['build.mjs']);
 const {currentTreeKey}=await import('./regress.mjs'),tree=currentTreeKey();
 if(!demoReportOk(tree,short)){step('Live Demo','node',['live-demo/run.mjs','--ci']);if(!demoReportOk(tree,short))throw new Error('relatório da Live Demo não confere com este commit')}
 const version=(readFileSync(join(ROOT,'CHANGELOG.md'),'utf8').match(/##\s*\[?v?(\d+\.\d+\.\d+[^\]\s]*)/)||[])[1]||null;
 const notes=cur?.full?git('log','--format=%s','-8',cur.full+'..'+sha).split('\n').filter(Boolean):git('log','--format=%s','-5').split('\n');
 const date=git('log','-1','--format=%cd','--date=format:%d/%m/%Y %H:%M');
 const dest=join(h,'releases',short),tmp=dest+'.tmp';rmSync(tmp,{recursive:true,force:true});cpSync(join(ROOT,'dist'),tmp,{recursive:true});
 // DOM ANIMATION ENGINE: the owner's private model cache goes ONLY into this private release (never dist/, never Git):
 // Riot assets are private use only (IP-INVENTORY). Without the cache the 3D view uses the original figures.
 const pm=join(ROOT,'.cache','models'),withModels=existsSync(join(pm,'manifest.json'));if(withModels)cpSync(pm,join(tmp,'private-models'),{recursive:true});
 {let h=injectBadge(readFileSync(join(tmp,'index.html'),'utf8'),{sha:short,version,date,ci,notes});
  // marks this private release as having the private models (ui-anim3d.js only looks for them when marked)
  if(withModels)h=h.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta name="nexus-private-models" content="1">');
  writeFileSync(join(tmp,'index.html'),h)}
 writeFileSync(join(tmp,'release.json'),JSON.stringify({sha:short,full:sha,version,date,ci,tree,notes},null,1));
 rmSync(dest,{recursive:true,force:true});renameSync(tmp,dest);
 const ltmp=join(h,'launcher.mjs.tmp');cpSync(join(ROOT,'tools','demo-launcher.mjs'),ltmp);renameSync(ltmp,join(h,'launcher.mjs'));
 writeCurrent(h,{sha:short,full:sha,version,date,ci,prev:cur?.sha||null,promoted:new Date().toISOString()});
 const rel=readdirSync(join(h,'releases')).filter(d=>!d.endsWith('.tmp')).map(d=>({sha:d,time:statSync(join(h,'releases',d)).mtimeMs}));
 for(const d of toPrune(rel,{current:short,prev:cur?.sha,running:runningSha(h)}))rmSync(join(h,'releases',d),{recursive:true,force:true});
 console.log('demo privada agora em '+short+(runningSha(h)&&runningSha(h)!==short?' (a sessão aberta continua na versão anterior até fechar)':''))}

function rollback(){const h=home(),cur=readCurrent(h);if(!cur?.prev||!existsSync(join(h,'releases',cur.prev,'index.html')))throw new Error('não há versão anterior para voltar');
 const info=JSON.parse(readFileSync(join(h,'releases',cur.prev,'release.json'),'utf8'));writeCurrent(h,{...info,prev:cur.sha,promoted:new Date().toISOString(),rollback:true});console.log('demo voltou para '+cur.prev)}

// Desktop shortcut: real Desktop folder from .NET (OneDrive redirection included), no elevation, idempotent.
function shortcut(){const h=home();if(!existsSync(join(h,'launcher.mjs')))throw new Error('promova uma versão antes de criar o atalho');
 const ps=`$d=[Environment]::GetFolderPath('Desktop');if(-not $d -or -not (Test-Path -LiteralPath $d)){Write-Error 'Desktop não encontrado';exit 4}
$p=Join-Path $d $env:DEMO_LNK;$w=New-Object -ComObject WScript.Shell;$s=$w.CreateShortcut($p);$s.TargetPath=$env:DEMO_NODE;$s.Arguments='"'+$env:DEMO_LAUNCHER+'"';$s.WorkingDirectory=$env:DEMO_HOME;$s.WindowStyle=7;$s.Description='DOM Esports Manager - demo privada offline (último build validado)';$s.IconLocation=$env:DEMO_NODE+',0';$s.Save()
$r=$w.CreateShortcut($p);Write-Output ($p+'|'+$r.TargetPath+'|'+$r.Arguments)`;
 const out=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',ps],{encoding:'utf8',env:{...process.env,DEMO_LNK:SHORTCUT,DEMO_NODE:process.execPath,DEMO_LAUNCHER:join(h,'launcher.mjs'),DEMO_HOME:h}}).trim();
 const [p,target,args]=out.split('|');if(target.toLowerCase()!==process.execPath.toLowerCase()||!args.includes('launcher.mjs'))throw new Error('atalho não confere: '+out);console.log('atalho: '+p)}

if(process.argv[1]===fileURLToPath(import.meta.url)){const [cmd]=process.argv.slice(2),f=x=>process.argv.includes(x);
 try{if(cmd==='promote')await promote({localOnly:f('--local-only'),force:f('--force')});
  else if(cmd==='rollback')rollback();else if(cmd==='shortcut')shortcut();
  else if(cmd==='status'){const c=readCurrent();console.log(c?`demo: ${c.sha} (${c.date}, CI ${c.ci})${c.prev?' · anterior '+c.prev:''}${runningSha()?' · aberta: '+runningSha():''}`:'nenhuma versão promovida')}
  else{console.log('Uso: node tools/private-demo.mjs promote [--local-only] [--force] | status | rollback | shortcut');process.exitCode=2}}
 catch(e){console.error('demo privada: '+e.message);process.exitCode=1}}
