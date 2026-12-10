// Publishes the owner's TEST site (Vercel project dom-manager-jogo, authorised by the owner; never production):
// builds the COMMITTED tree only (local crests never go), stamps the version on screen and, while guest access is on,
// adds /online: a fixed, shareable address with a page that leads to the current rooms tunnel.
//   node tools/publish-test.mjs "o que mudou"      (--dry builds without publishing)
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,rmSync,existsSync,readdirSync,copyFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {vercelWith} from './web-headers.mjs';
import {fileURLToPath} from 'node:url';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),SITE='https://dom-manager-jogo.vercel.app';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NOTICE='Projeto de fã, sem afiliação nem licença da Riot Games ou dos clubes.';

// version (optional): the running version, read by ui-update.js to tell when version.json moves on
export function stamp(html,text,version){
 if(version&&/^[0-9a-f]{4,40}$/.test(version)&&html.includes('</head>'))html=html.replace('</head>',()=>`<meta name="nexus-version" content="${version}"></head>`);
 const room='<style id="testStampRoom">body{padding-bottom:84px}</style>';
 const box=room+`<div id="testStamp" role="note" style="position:fixed;left:8px;bottom:8px;z-index:9999;max-width:min(92vw,520px);padding:6px 10px;border-radius:8px;background:#14090bee;border:1px solid #f1556a88;color:#f7eef0;font:12px/1.35 system-ui,sans-serif;cursor:pointer" title="toque para esconder" onclick="this.remove();document.getElementById('testStampRoom')?.remove()">${esc(text)} · <a href="contato.html" target="_blank" rel="noopener" style="color:#ff8a98" onclick="event.stopPropagation()">Contato</a> · <a href="privacidade.html" target="_blank" rel="noopener" style="color:#ff8a98" onclick="event.stopPropagation()">Privacidade</a></div>`;
 return html.includes('</body>')?html.replace('</body>',()=>box+'</body>'):html+box;
}
// One address for players: while guest access is on, the site itself offers the rooms and forwards /api to the tunnel.
export function oneLink(url){
 if(!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url||''))return null;
 return {vercel:JSON.stringify({rewrites:[{source:'/api/:path*',destination:url+'/api/:path*'}]}),
  config:'window.NEXUS_ROOMS_API="/api";window.NEXUS_ROOMS_LAB=false;window.NEXUS_ROOMS_AUTH="convite";\n',
  online:'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/"><a href="/">DOM Esports Manager</a>'};
}
// Google sign-in (owner order 2026-12-09): login-config.js carries the Firebase WEB config, which the owner keeps in
// .cache/firebase-config.json (git-ignored). Analytics (measurementId) is dropped on purpose.
export function loginConfig(cfg){
 const need=['apiKey','authDomain','projectId','appId'];
 if(!cfg||need.some(k=>typeof cfg[k]!=='string'||!cfg[k]))return null;
 if(!/^[a-z0-9-]+\.firebaseapp\.com$/.test(cfg.authDomain)||!/^[a-z0-9-]+$/.test(cfg.projectId))return null;
 const fb={};for(const k of [...need,'storageBucket','messagingSenderId'])if(typeof cfg[k]==='string')fb[k]=cfg[k];
 return 'window.NEXUS_LOGIN={firebase:'+JSON.stringify(fb)+'};\n';
}
// only a Quick Tunnel address is ever linked
export function onlinePage(url,when){
 const ok=/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url||'');
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>DOM Esports Manager · Salas online</title>
<meta property="og:title" content="DOM Esports Manager · Salas online"><meta property="og:description" content="Monte seu time e jogue contra um amigo. Entrada por convite."><meta property="og:type" content="website"><meta property="og:url" content="${SITE}/online">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:radial-gradient(120% 80% at 50% 0,#4a0e18,#14090b 60%,#0a0708);color:#f7eef0;font:16px/1.5 system-ui,sans-serif;text-align:center}
main{max-width:440px}small{display:block;color:#b99aa0;font-size:12px;margin-top:20px}h1{font-size:clamp(30px,9vw,46px);line-height:1.05;margin:8px 0 12px;letter-spacing:.02em;text-transform:uppercase}b.k{color:#f1556a;font-size:13px;letter-spacing:.3em}
a{display:block;padding:16px;border-radius:12px;margin-top:14px;text-decoration:none;font-weight:800;color:#f7eef0;border:1px solid #f1556a66}a.go{background:linear-gradient(135deg,#e0243f,#8f1125);border:0;font-size:18px}a:focus-visible{outline:3px solid #fff}</style></head>
<body><main><b class="k">DOM ESPORTS MANAGER</b><h1>Salas online</h1><p>Monte seu time e jogue contra um amigo.<br>Você precisa de um <strong>código de convite</strong>.</p>
${ok?`<a class="go" href="${url}">Entrar nas salas</a>`:'<p><strong>As salas estão desligadas agora.</strong></p>'}<a href="/">Jogar sozinho</a>
<small>${NOTICE}</small></main></body></html>`;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const dry=process.argv.includes('--dry'),withArt=process.argv.includes('--com-escudos'),withLogin=process.argv.includes('--com-login'),note=process.argv.slice(2).find(a=>!a.startsWith('--'))||'';
 const git=(...a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8'}).trim();
 const sha=git('rev-parse','--short','HEAD'),cache=join(ROOT,'.cache'),tree=join(cache,'publish-tree'),dist=join(tree,'dist');
 rmSync(tree,{recursive:true,force:true});mkdirSync(tree,{recursive:true});
 git('archive','--format=tar','-o',join(cache,'publish-tree.tar'),'HEAD');execFileSync('tar',['-xf','../publish-tree.tar'],{cwd:tree});
 // crests and shirts (local, git-ignored) go only when the owner asked for them on the run: --com-escudos (owner order 09/12)
 if(withArt&&existsSync(join(ROOT,'logos'))){mkdirSync(join(tree,'logos'),{recursive:true});for(const f of readdirSync(join(ROOT,'logos')).filter(f=>/.(webp|png)$/.test(f)))copyFileSync(join(ROOT,'logos',f),join(tree,'logos',f))}
 execFileSync(process.execPath,['build.mjs'],{cwd:tree,stdio:'ignore'});
 if(!withArt&&existsSync(join(dist,'logos'))&&readdirSync(join(dist,'logos')).length)throw new Error('escudos no pacote: publicação recusada (use --com-escudos só com ordem do titular)');
 const day=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',day:'2-digit',month:'2-digit'}).format(new Date());
 const index=join(dist,'index.html');writeFileSync(index,stamp(readFileSync(index,'utf8'),`Projeto de fã, sem afiliação nem licença da Riot Games ou dos clubes · versão ${sha}`,sha));
 let guest=null;try{guest=JSON.parse(readFileSync(join(cache,'beta-access.json'),'utf8'))}catch{}
 if(withLogin){let c=null;try{c=loginConfig(JSON.parse(readFileSync(join(cache,'firebase-config.json'),'utf8')))}catch{}
  if(!c)throw new Error('login: falta .cache/firebase-config.json válido (apiKey, authDomain, projectId, appId)');
  writeFileSync(join(dist,'login-config.js'),c)}
 mkdirSync(join(dist,'online'),{recursive:true});
 const one=oneLink(guest?.url);
 // security + cache headers always; the /api rewrite and rooms config only while guest access is on
 writeFileSync(join(dist,'vercel.json'),JSON.stringify(vercelWith(one?JSON.parse(one.vercel):{})));
 if(one)writeFileSync(join(dist,'rooms-config.js'),one.config);
 writeFileSync(join(dist,'version.json'),JSON.stringify({v:sha}));
 writeFileSync(join(dist,'online','index.html'),one?one.online:onlinePage(guest?.url,''));
 if(dry){console.log('pacote pronto, sem publicar: '+dist);process.exit(0)}
 const vercel=args=>execFileSync('npx',['--offline','--yes','vercel@68.7.0',...args,'--scope','dombeyel-6868'],{cwd:dist,stdio:'ignore',shell:process.platform==='win32'});
 vercel(['link','--yes','--project','dom-manager-jogo']);vercel(['deploy','--prod','--yes']);
 let live=false;for(let i=0;i<20&&!live;i++){live=(await fetch(SITE+'/?v='+sha+i).then(r=>r.text())).includes('versão '+sha);if(!live)await new Promise(r=>setTimeout(r,3000))}
 rmSync(tree,{recursive:true,force:true});rmSync(join(cache,'publish-tree.tar'),{force:true});
 console.log(live?`no ar: ${sha}\n  jogo${one?' e salas (um link só)':''}: ${SITE}`:'publicado, mas a versão nova ainda não apareceu');
}
