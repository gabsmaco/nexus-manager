// "No button without effect" (queue v1-roteiro-30min): every action a screen renders (btn('label','x') or
// data-a="x") must have a handler somewhere: a case in the core dispatcher, a closest('[data-a="x"]') /
// dataset.a==='x' check in a module, or an entry in an action map. Static and offline; the Live Demo walk
// complements it by checking each screen has a next action and explained empty states.
//   node tools/action-audit.mjs        list rendered actions without a handler (exit 1 if any)
import {readFileSync,readdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
export function uiFiles(root=ROOT){
 const html=readFileSync(join(root,'index.html'),'utf8');
 return [...html.matchAll(/<script(?: defer)? src="([^"]+\.js)"/g)].map(m=>m[1]).filter(f=>!/^(data|real-|leaguepedia-data|team-org-data|roster-data)/.test(f));
}
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// actions rendered: btn('label','action'...) and data-a="action" literals (template parts skipped)
export function rendered(src){
 const out=new Set();
 for(const m of src.matchAll(/\bbtn\(\s*(?:'[^']*'|"[^"]*"|`[^`]*`|[^,()]+(?:\([^()]*\))?)\s*,\s*['"]([a-z][a-z0-9-]*)['"]/gi))out.add(m[1]);
 for(const m of src.matchAll(/data-a=\\?["']([a-z][a-z0-9-]*)\\?["']/gi))out.add(m[1]);
 return out;
}
// is there a handler for `a` in the concatenated sources?
export function handled(a,src){
 const A=esc(a);
 return [
  new RegExp(`case\\s*['"]${A}['"]`),                       // core switch
  new RegExp(`\\[data-a=\\\\?["']${A}\\\\?["']\\]`),         // closest('[data-a="x"]') / querySelector
  new RegExp(`(?:dataset\\.a|\\ba)\\s*={2,3}\\s*['"]${A}['"]`), // a==='x'
  new RegExp(`['"]${A}['"]\\s*:\\s*(?:\\(|function|async|[a-zA-Z_$])`), // action map {'x':()=>…}
  new RegExp(`(?:^|[{,\\s])${A}\\s*:\\s*(?:\\(|function|async\\b)`,'m'), // action map {x:()=>…}
  new RegExp(`\\[(?:['"][a-z0-9-]+['"],\\s*)*['"]${A}['"](?:,\\s*['"][a-z0-9-]+['"])*\\]\\s*\\.includes\\(`), // ['x','y'].includes(a)
  new RegExp(`\\ba\\s*!==?\\s*['"]${A}['"]`)                // guard: if(a!=='x'&&a!=='y')return
 ].some(r=>r.test(src))
  // prefix selector: closest('[data-a^="dsm"]')
  ||[...src.matchAll(/\[data-a\^=\\?["']([a-z0-9-]+)\\?["']\]/gi)].some(m=>a.startsWith(m[1]))
  // anchored regex tested against the action: /^ac(up|down)$/.test(b.dataset.a)
  ||[...src.matchAll(/\/(\^[^/\n]{1,200}\$)\/[a-z]*\.test\(\s*[a-zA-Z_$.]*(?:dataset\.a|\ba)\b/g)].some(m=>{try{return new RegExp(m[1]).test(a)}catch{return false}});
}
export function audit(root=ROOT){
 const files=uiFiles(root),srcs=files.map(f=>{try{return readFileSync(join(root,f),'utf8')}catch{return ''}}),all=srcs.join('\n;\n');
 const where={};files.forEach((f,i)=>{for(const a of rendered(srcs[i]))(where[a]??=[]).push(f)});
 const missing=Object.keys(where).filter(a=>!handled(a,all)).sort();
 return {files:files.length,actions:Object.keys(where).length,missing:missing.map(a=>({action:a,files:where[a]}))};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const r=audit();
 console.log(`${r.actions} ações renderizadas em ${r.files} arquivos de interface; sem handler: ${r.missing.length}`);
 for(const m of r.missing)console.log(`  ${m.action}  (${m.files.join(', ')})`);
 process.exit(r.missing.length?1:0);
}
