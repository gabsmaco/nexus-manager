// Curated pack of REAL game captures for the trailer/marketing work (COORDENACAO.md, DOM-MARKETING-01).
// Source: a green Live Demo report (synthetic test save). One JPEG per screen (first shot of each feature), the
// raw webm footage if the run used --video, and a manifest with commit, viewport and module per file.
// Refuses a report with failures. Portraits/crests are under the PI gate: internal use only until the owner decides.
// Usage: node tools/capture-pack.mjs [reportDir] [--max 24]   (one Edge process; run mem-guard first)
import {readFileSync,existsSync,mkdirSync,readdirSync,copyFileSync,statSync,writeFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('..',import.meta.url));
export const featureOf=f=>basename(f,'.png').replace(/^\d{4}-/,'').replace(/-FALHA$/,'');
// first shot of each feature, failures excluded, stable order
// screen visible in the shot (the step's end state), recorded by the Live Demo; null for older reports
export const screenOf=(rep,f)=>(rep.steps||[]).find(s=>s.shot&&s.shot.endsWith('/'+f))?.screen||null;
export function pick(files,max=24){const seen=new Set(),out=[];for(const f of [...files].sort()){if(!/^\d{4}-.*\.png$/.test(f)||/-FALHA\.png$/.test(f))continue;const k=featureOf(f);if(seen.has(k))continue;seen.add(k);out.push(f);if(out.length>=max)break}return out}
// a report fit for an external, PI-neutral pack: captured without the harness HUD and with no portrait/crest/champion art
export function cleanReport(rep){const why=[];if(rep?.capture!==true)why.push('Live Demo sem --capture (painel da demo nas imagens)');
 if(!Number.isInteger(rep?.mediaRequests))why.push('relatório sem contagem de mídia de terceiros');else if(rep.mediaRequests>0)why.push(rep.mediaRequests+' pedidos de retrato/escudo/arte de campeão (use a build --pi-neutro)');
 return {ok:!why.length,why}}

async function main(){
 const args=process.argv.slice(2),maxI=args.indexOf('--max'),max=maxI>=0?+args[maxI+1]:24;
 const dir=args.find(a=>!a.startsWith('--')&&a!==String(max))||JSON.parse(readFileSync(join(root,'live-demo','reports','latest.json'),'utf8')).dir;
 const rep=JSON.parse(readFileSync(join(dir,'report.json'),'utf8')),sum=rep.summary||{};
 if(!(sum.failing===0&&sum.errors===0&&sum.features>0)){console.error('relatório com falhas: não gero pacote ('+JSON.stringify(sum)+')');process.exit(1)}
 const commit=String(rep.commit||sum.commit||'').slice(0,7)||'desconhecido';
 // the pack is labelled with a commit: only a report of the current, clean HEAD may produce it
 const {execSync}=await import('node:child_process'),head=execSync('git rev-parse --short=7 HEAD',{cwd:root}).toString().trim(),dirty=execSync('git status --porcelain --untracked-files=no',{cwd:root}).toString().trim();
 if(commit!==head||dirty){console.error('relatório de '+commit+', HEAD '+head+(dirty?' com alterações locais':'')+': rode a Live Demo no HEAD limpo antes');process.exit(1)}
 // capturas-limpas: --neutro demands a clean HUD (Live Demo --capture) and zero third-party media (build --pi-neutro)
 const neutral=args.includes('--neutro'),clean=cleanReport(rep);
 if(neutral&&!clean.ok){console.error('pacote neutro recusado: '+clean.why.join('; '));process.exit(1)}
 const dest=join(root,'docs','media','capturas',commit+(neutral?'-neutro':''));if(existsSync(dest)){console.log('pacote já existe: '+dest);return}
 mkdirSync(dest,{recursive:true});
 const shots=pick(readdirSync(join(dir,'shots')),max);
 const req=createRequire(join(root,'live-demo','run.mjs'));const {chromium}=req('playwright-core');
 const exe=process.env.NEXUS_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
 const b=await chromium.launch({executablePath:exe,headless:true});const files=[];
 try{const p=await b.newPage();
  for(const [i,f] of shots.entries()){
   const src=join(dir,'shots',f);await p.goto(pathToFileURL(src).href);
   const {w,h}=await p.evaluate(()=>{const im=document.images[0];return {w:im.naturalWidth,h:im.naturalHeight}});
   const scale=Math.min(1,1280/w);await p.setViewportSize({width:Math.round(w*scale),height:Math.round(h*scale)});
   await p.evaluate(s=>{const im=document.images[0];document.body.style.margin='0';im.style.width=(im.naturalWidth*s)+'px';im.style.display='block'},scale);
   const name=String(i+1).padStart(2,'0')+'-'+featureOf(f).slice(0,60)+'.jpg',buf=await p.screenshot({type:'jpeg',quality:80});
   writeFileSync(join(dest,name),buf);files.push({file:name,module:featureOf(f).replace(/_/g,' '),screen:screenOf(rep,f),note:'estado final do passo',kind:'tela',bytes:buf.length,sha256:createHash('sha256').update(buf).digest('hex')});
  }
 }finally{await b.close()}
 const vdir=join(dir,'video');
 if(existsSync(vdir))for(const v of readdirSync(vdir).filter(x=>x.endsWith('.webm'))){const st=statSync(join(vdir,v));if(st.size>40*1024*1024)continue;
  copyFileSync(join(vdir,v),join(dest,v));files.push({file:v,module:'execução completa da Live Demo',kind:'vídeo bruto',bytes:st.size})}
 const manifest={v:1,commit,report:basename(dir),summary:sum,created:new Date().toISOString(),neutro:neutral,capture:rep.capture===true,mediaRequests:rep.mediaRequests??null,
  uso:'interno: capturas reais de save de teste com dados simulados; retratos e escudos sob gate PI; não publicar sem autorização do titular; proibido vídeo generativo simulando gameplay',files};
 writeFileSync(join(dest,'manifest.json'),JSON.stringify(manifest,null,1)+'\n');
 console.log('pacote: '+dest+' ('+files.length+' arquivos, '+Math.round(files.reduce((n,f)=>n+f.bytes,0)/1024)+' KB)');
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])main().catch(e=>{console.error(String(e.message||e));process.exit(1)});
