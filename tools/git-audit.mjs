// Full Git audit (owner's standing order, 2026-12-04): everything requested in PR #1 / the queue is checked against what
// the repository actually holds: redesign, icons and image references, player/staff/crest images, rosters, queue,
// pending reviews and tests. Read-only on code and data; writes docs/dev/GIT-AUDIT.md and .cache/git-audit.json.
// Every gap gets an owner (Claude, Gemini via a briefing in ~/DOM-Research, or the titular when it is their decision).
//   node tools/git-audit.mjs [--write] [--due]     (--due: exit 0 when an audit is due, 1 otherwise)
// Cadence: every 3 cycles (the cycle-report rhythm) or every 4 h of production, whichever comes first.
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,statSync} from 'node:fs';
import {join,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),C=join(ROOT,'.cache');
export const EVERY_MS=4*3600e3,EVERY_CYCLES=3;
const rd=(f,d=null)=>{try{return readFileSync(join(ROOT,f),'utf8')}catch{return d}};
const json=(f,d=null)=>{const t=rd(f);if(t==null)return d;try{return JSON.parse(t)??d}catch{return d}}; // JSON.parse(null) is null, not an error (CI has no .cache)

// topics the owner listed + keywords used to find what PR #1 asked about each one
export const TOPICS=[
 {id:'redesign',name:'Redesign',kw:/redesign|tokens?\b|design system|identidade visual/i},
 {id:'icones',name:'Ícones e referências de imagem',kw:/[íi]cones?\b|icon/i},
 {id:'fotos',name:'Fotos dos jogadores',kw:/fotos? (dos|de) jogador|retratos?/i},
 {id:'comissao',name:'Fotos de treinadores e comissão técnica',kw:/comiss[ãa]o|treinador|coach|staff|tockers/i},
 {id:'escudos',name:'Escudos dos clubes',kw:/escudos?|logos?\b|crest/i},
 {id:'elencos',name:'Elencos',kw:/elencos?|roster|inscri/i},
];

// asset references in published code that point at files the repository/pack does not have
export function brokenRefs(files,read,exists){const out=[];
 for(const f of files){const s=read(f);if(!s)continue;
  for(const m of s.matchAll(/(?:src|href)\s*=\s*["']([^"'#?]+\.(?:png|jpe?g|webp|svg|gif|ico))["']|url\(\s*["']?([^"')#?]+\.(?:png|jpe?g|webp|svg|gif|ico))/gi)){
   const p=(m[1]||m[2]).replace(/^\.\//,'');if(/^(https?:|data:|\/\/)|\$\{/.test(p))continue;if(!exists(p))out.push({file:f,ref:p})}}
 return out}

export function decide(t,facts){ // status + owner from facts only
 const gap=facts.some(f=>f.gap),blocked=facts.some(f=>f.blocked);
 return {...t,facts,status:!gap?'ok':blocked&&facts.filter(f=>f.gap).every(f=>f.blocked)?'bloqueado':'falta'}}

export async function audit({token=process.env.GH_TOKEN,now=Date.now()}={}){
 const Q=(json('docs/dev/queue.json',{tasks:[]}).tasks)||[];const open=Q.filter(x=>!['feito','substituido'].includes(x.state));
 const task=id=>Q.find(x=>x.id===id);
 // images (visual-audit, read-only)
 const VA=await import('./visual-audit.mjs');const {D,S}=VA.loadData(ROOT);
 const zip=join(ROOT,'nexus-portraits.zip');let files=[];try{files=VA.packNames(readFileSync(zip)).filter(n=>/^photos\/.+\.webp$/.test(n))}catch{}
 for(const d of ['photos','logos'])try{for(const f of readdirSync(join(ROOT,d)))files.push(d+'/'+f)}catch{}
 const a=VA.audit({D,S,files});const sum=o=>Object.values(o).reduce((s,r)=>{for(const k in r)s[k]=(s[k]||0)+r[k];return s},{});
 const pl=sum(a.players),te=sum(a.teams);
 const sp=(()=>{const vm2=globalThis;try{const c={window:{}};new Function('window',rd('staff-photos.js',''))(c.window);return c.window.NEXUS_STAFF_PHOTOS||{}}catch{return {}}})();
 const emp=Object.values(S.people||{}).filter(s=>s.status==='EMPREGADO'),empMiss=emp.filter(s=>!sp[s.id]);
 // redesign
 let tl=null;try{const T=await import('./token-lint.mjs');const fl=T.cssFiles();tl=T.measure(fl,f=>readFileSync(join(ROOT,f),'utf8'))}catch{}
 const tlTot=tl?Object.values(tl.per||{}).reduce((s,r)=>({colors:s.colors+(r.colors||0),fontPx:s.fontPx+(r.fontPx||0)}),{colors:0,fontPx:0}):null;
 // icons / image references in what the build publishes
 const pub=readdirSync(ROOT).filter(f=>/\.(js|css|html)$/.test(f)&&!/^(sw|build)\./.test(f));
 const inPack=new Set(files);const br=brokenRefs(pub,f=>rd(f,''),p=>inPack.has(p)||existsSync(join(ROOT,p)));
 // rosters
 const rg=(rd('docs/dev/ROSTER-GAPS.md','').match(/\*\*Total:\*\*\s*(\d+)\/(\d+)/)||[]);
 // PR #1 requests per topic (latest 3), when a token is available
 let comments=null;if(token){try{const P=await import('./pr-reviews.mjs');const repo=(execFileSync('git',['remote','get-url','origin'],{cwd:ROOT,encoding:'utf8'}).match(/github\.com[:/](.+?)(\.git)?\s*$/)||[])[1];
  comments=await P.fetchAll(`https://api.github.com/repos/${repo}/issues/1/comments?per_page=100`,{authorization:'Bearer '+token,accept:'application/vnd.github+json','user-agent':'nexus-git-audit'})}catch(e){comments=null}}
 const asks=t=>comments?comments.filter(c=>/^\s*## (CHATGPT|GEMINI|MUSE)-REVIEW/.test(c.body||'')||!/^\s*## CLAUDE-REVIEW/.test(c.body||'')).filter(c=>t.kw.test(c.body||'')).slice(-3).map(c=>({id:c.id,at:c.created_at,title:String(c.body).split('\n').find(l=>l.trim()&&!/^## /.test(l))?.trim().slice(0,140)||''})):null;
 const st=id=>{const x=task(id);return x?`${id}: ${x.state}`:`${id}: não está na fila`};
 const R={
  redesign:[{txt:`Lint de tokens: ${tlTot?`${tlTot.colors} cores soltas e ${tlTot.fontPx} font-size em px fora dos tokens`:'indisponível'}`,gap:!!tlTot&&(tlTot.colors+tlTot.fontPx)>0,owner:'Claude + Gemini (migração por módulo)'},
   ...['design-tokens','redesign','redesign-handoff'].map(id=>({txt:st(id),gap:task(id)&&task(id).state!=='feito',owner:'Claude + Gemini'}))],
  icones:[{txt:br.length?`${br.length} referência(s) de imagem quebrada(s): ${br.slice(0,6).map(b=>b.file+' → '+b.ref).join('; ')}`:'Nenhuma referência de imagem quebrada no código publicado',gap:br.length>0,owner:'Claude'}],
  fotos:[{txt:`Jogadores com retrato: ${pl.image}/${pl.total} (${pl.missing} sem retrato; quebrados ${pl.broken||0}; órfãos ${a.orphans.length}; nome divergente ${a.mismatch.length})`,gap:pl.missing>0||a.orphans.length>0,owner:'Claude (associação) · Gemini + Claude (fonte autorizada de imagens novas) · titular autoriza o uso',blocked:a.orphans.length===0&&a.mismatch.length===0}],
  comissao:[{txt:`Comissão empregada com foto: ${emp.length-empMiss.length}/${emp.length}. Sem foto: ${empMiss.map(s=>s.nick+' ('+(s.team||'?')+')').join(', ')||'nenhum'}`,gap:empMiss.length>0,blocked:true,owner:'Gemini + Claude pesquisam fonte autorizada (a CDN da Leaguepedia recusa, HTTP 403, sem contorno) · titular autoriza o uso · Claude associa por identidade'},
   {txt:`Tockers com foto: ${sp['lp:tockers']?'sim':'NÃO'}`,gap:!sp['lp:tockers'],owner:'Claude'}],
  escudos:[{txt:`Escudos com arquivo: ${te.crestFile}/${te.total} (os demais usam o escudo provisório rotulado)`,gap:te.fallback>0,blocked:true,owner:'Gemini + Claude pesquisam fontes (clubes, Wikimedia Commons, GRID, PandaScore, Liquipedia) · titular autoriza o uso (escudos-acervo)'}],
  elencos:[{txt:rg.length?`Times Tier 1 completos: ${rg[1]}/${rg[2]} (docs/dev/ROSTER-GAPS.md)`:'relatório de vagas ausente',gap:!rg.length||rg[1]!==rg[2],owner:'Claude (coleta pela CI, lote ≤5) · Gemini (imprensa e anúncios 2027 para todos os times)'}],
 };
 const topics=TOPICS.map(t=>({...decide(t,R[t.id]),asks:asks(t)}));
 const p12=Q.filter(x=>x.prio<=2),done12=p12.filter(x=>x.state==='feito').length;
 const owner=open.filter(x=>x.needsOwner).map(x=>x.id);
 const reviews=json('.cache/reviews-summary.json',{});const reg=json('.cache/regress-last.json',null);
 return {at:new Date(now).toISOString(),head:execFileSync('git',['rev-parse','--short','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim(),topics,
  queue:{p12:p12.length,done12,openP1:open.filter(x=>x.prio===1).map(x=>x.id+' ('+x.state+')'),owner},reviewsPending:reviews.pending??null,prRead:!!comments,regression:reg?{ok:reg.ok,passed:reg.passed,total:reg.total}:null};
}
export function report(x){const ic={ok:'✅ OK',falta:'❌ FALTA',bloqueado:'⏸ AGUARDANDO FONTE AUTORIZADA (IAs pesquisando; o titular só autoriza o uso)'};
 return `# Auditoria completa do Git\n\nGerado por \`node tools/git-audit.mjs --write\` em ${x.at} sobre ${x.head}. Cadência: a cada ${EVERY_CYCLES} ciclos ou ${EVERY_MS/3600e3} h de produção. Somente leitura; cada lacuna tem um responsável.\n\n`+
 x.topics.map(t=>`## ${t.name}: ${ic[t.status]}\n${t.facts.map(f=>`- ${f.gap?(f.blocked?'⏸':'❌'):'✅'} ${f.txt}${f.gap?` — **responsável:** ${f.owner}`:''}`).join('\n')}\n${t.asks?(t.asks.length?`- Pedidos recentes no PR #1: ${t.asks.map(a=>`${a.id} (${a.at.slice(0,10)}: ${a.title.replace(/\|/g,'/')})`).join('; ')}`:'- Nenhum pedido no PR #1 com esse assunto'):'- PR #1 não consultado nesta execução (sem token)'}\n`).join('\n')+
 `\n## Fila do BETA\n- Prioridade 1–2 concluídas: ${x.queue.done12}/${x.queue.p12}\n- P1 em aberto: ${x.queue.openP1.join(', ')||'nenhuma'}\n- Dependem do titular: ${x.queue.owner.join(', ')||'nada'}\n- Revisões do PR #1 sem leitura: ${x.reviewsPending??'?'}\n`;
}
export function due({now=Date.now(),last=json('.cache/git-audit.json',null),cycles=null}={}){if(!last)return true;if(now-Date.parse(last.at)>=EVERY_MS)return true;return cycles!=null&&cycles>=EVERY_CYCLES}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.includes('--due'))process.exit(due()?0:1);
 const x=await audit();const md=report(x);
 if(process.argv.includes('--write')){writeFileSync(join(ROOT,'docs/dev/GIT-AUDIT.md'),md);mkdirSync(C,{recursive:true});writeFileSync(join(C,'git-audit.json'),JSON.stringify(x))}
 console.log(md);
}
