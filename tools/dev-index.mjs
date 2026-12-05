// Development index (CHATGPT-REVIEW 7364582356): one concise map of files and public symbols, so an agent can resume
// without rereading the code. Generated, never hand-edited: node tools/dev-index.mjs  ->  docs/dev/INDEX.md
// Per file: size, first header comment line, public symbols (E.x / window.X / export function|const).
// Data bundles (*-data.js, real-players-*.js) are listed by size only. Stamped with the commit it was generated from.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('..',import.meta.url));
export function describe(src){
 const head=(src.match(/^\s*(?:\/\/|\/\*+)\s*(.+)/)||[])[1]||'';
 const sym=new Set();for(const re of [/\bE\.([A-Za-z_$][\w$]*)\s*=\s*(?:function|\(|async)/g,/\bwindow\.(Nexus[\w$]*|Dom[\w$]*|NEXUS_[\w$]*)\s*=/g,/\broot\.(Nexus[\w$]*)\s*=/g,/^export\s+(?:async\s+)?(?:function|const|let)\s+([\w$]+)/gm])for(const m of src.matchAll(re))sym.add(m[1]);
 return {head:head.replace(/\*\/\s*$/,'').trim().slice(0,140),symbols:[...sym].sort()};
}
const DATA=/(^|\/)(real-players-\d+|[\w-]+-data)\.js$|^data\.js$|^real-base\.js$/;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const files=execFileSync('git',['ls-files'],{cwd:ROOT,encoding:'utf8'}).split('\n').filter(f=>/\.(m?js)$/.test(f)&&!f.startsWith('referencias/')&&existsSync(ROOT+f)).sort();
 const commit=execFileSync('git',['rev-parse','--short','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
 const group=f=>f.startsWith('tests/')?'Testes':f.startsWith('tools/')?'Ferramentas':f.startsWith('live-demo/')?'Live Demo':DATA.test(f)?'Dados':f.startsWith('ui-')?'Interface':'Motor e lógica';
 const by={};for(const f of files)(by[group(f)]??=[]).push(f);
 let md=`# Índice de desenvolvimento (gerado por \`node tools/dev-index.mjs\`, commit ${commit})\n\nMapa curto para retomar sem reler o código. Não editar à mão. Estado e decisões: \`CHECKPOINT.md\`, \`ROADMAP.md\`, \`ARCHITECTURE.md\`, \`docs/ENGINEERING-CHECKLIST.md\`. Regressão com cache: \`node tools/regress.mjs [--cached]\`.\n`;
 for(const g of ['Motor e lógica','Interface','Dados','Ferramentas','Testes','Live Demo'])if(by[g]){
  md+=`\n## ${g}\n`;for(const f of by[g]){const src=readFileSync(ROOT+f,'utf8'),kb=(Buffer.byteLength(src)/1024).toFixed(0);
   if(g==='Dados'){md+=`- \`${f}\` (${kb} KB)\n`;continue}
   const d=describe(src);md+=`- \`${f}\` (${kb} KB)${d.head?': '+d.head:''}${d.symbols.length?`\n  - símbolos: ${d.symbols.slice(0,24).map(s=>'`'+s+'`').join(', ')}${d.symbols.length>24?` (+${d.symbols.length-24})`:''}`:''}\n`}}
 mkdirSync(ROOT+'docs/dev',{recursive:true});writeFileSync(ROOT+'docs/dev/INDEX.md',md);console.log('docs/dev/INDEX.md:',files.length,'arquivos,',(Buffer.byteLength(md)/1024).toFixed(1),'KB');
}
